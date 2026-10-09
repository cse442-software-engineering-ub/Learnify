<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/study_group_service.php';

$testDatabaseName = getenv('DB_NAME') ?: '';
if (substr($testDatabaseName, -5) !== '_test') {
    fwrite(STDERR, "Set DB_NAME to a dedicated database ending in _test, and apply database/study_groups.sql first.\n");
    exit(1);
}

$checks = 0;
function check(bool $condition, string $label): void
{
    global $checks;
    if (!$condition) {
        throw new RuntimeException("Failed: $label");
    }
    $checks++;
    echo "PASS: $label\n";
}

function checkError(callable $operation, int $status, string $message): void
{
    try {
        $operation();
    } catch (StudyGroupError $error) {
        check($error->status === $status && $error->getMessage() === $message, "$status $message");
        return;
    }
    throw new RuntimeException("Expected $status $message");
}

$database = null;
$userId = random_int(1000000000, 2000000000);
$otherUserId = $userId + 1;
$token = bin2hex(random_bytes(32));
$expiredToken = bin2hex(random_bytes(32));
$namePrefix = 'Integration ' . bin2hex(random_bytes(8));
$failed = false;
$createdGroupIds = [];
$createdTokenHashes = [];

try {
    $database = studyGroupDatabase();
    $addToken = $database->prepare('INSERT INTO study_group_auth_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
    $addToken->execute([hash('sha256', $token), $userId, gmdate('Y-m-d H:i:s', time() + 86400)]);
    $createdTokenHashes[] = hash('sha256', $token);
    $addToken->execute([hash('sha256', $expiredToken), $userId, '2000-01-01 00:00:00']);
    $createdTokenHashes[] = hash('sha256', $expiredToken);
    $_SESSION = [];
    $_SERVER['HTTP_AUTH_TOKEN'] = $token;
    check(studyGroupUser($database) === $userId, 'valid token resolves its student ID');

    unset($_SERVER['HTTP_AUTH_TOKEN']);
    checkError(function () use ($database) { studyGroupUser($database); }, 401, 'Unauthorized');
    $_SERVER['HTTP_AUTH_TOKEN'] = 'invalid-token';
    checkError(function () use ($database) { studyGroupUser($database); }, 401, 'Unauthorized');
    $_SERVER['HTTP_AUTH_TOKEN'] = $expiredToken;
    checkError(function () use ($database) { studyGroupUser($database); }, 401, 'Unauthorized');

    $payload = ['user_id' => $userId, 'group_name' => "$namePrefix Algorithms Study Crew", 'course_code' => 'CSE331', 'group_size' => 5];
    foreach (['', '   '] as $missingName) {
        $invalid = array_merge($payload, ['group_name' => $missingName]);
        checkError(function () use ($invalid, $userId) { validateStudyGroup($invalid, $userId); }, 400, 'Group name is required');
    }
    $missingCourse = $payload;
    unset($missingCourse['course_code']);
    checkError(function () use ($missingCourse, $userId) { validateStudyGroup($missingCourse, $userId); }, 400, 'Course selection is required');
    $invalidCourse = array_merge($payload, ['course_code' => 'CSE999']);
    checkError(function () use ($invalidCourse, $userId) { validateStudyGroup($invalidCourse, $userId); }, 400, 'Please select a valid class');
    $spoofedUser = array_merge($payload, ['user_id' => $otherUserId]);
    checkError(function () use ($spoofedUser, $userId) { validateStudyGroup($spoofedUser, $userId); }, 403, 'User ID does not match the authenticated user');
    foreach ([0, 1, 101, 4.5, '5'] as $invalidSize) {
        $invalid = array_merge($payload, ['group_size' => $invalidSize]);
        checkError(function () use ($invalid, $userId) { validateStudyGroup($invalid, $userId); }, 400, 'Group size must be a whole number between 2 and 100');
    }
    $beforeCreation = $database->prepare('SELECT COUNT(*) FROM study_groups WHERE created_by = ?');
    $beforeCreation->execute([$userId]);
    check((int) $beforeCreation->fetchColumn() === 0, 'invalid requests have not inserted a group');

    $group = validateStudyGroup($payload, $userId);
    $groupId = createStudyGroupRecord($database, $group);
    $createdGroupIds[] = $groupId;
    check($groupId > 0, 'creation returns a dynamic group ID');
    $findGroup = $database->prepare('SELECT * FROM study_groups WHERE group_id = ?');
    $findGroup->execute([$groupId]);
    $row = $findGroup->fetch();
    check($row !== false && (int) $row['created_by'] === $userId && $row['group_name'] === $payload['group_name'] && $row['course_code'] === 'CSE331' && (int) $row['group_size'] === 5, 'the database record matches the submitted group');
    $membership = $database->prepare('SELECT role FROM group_memberships WHERE group_id = ? AND user_id = ?');
    $membership->execute([$groupId, $userId]);
    check($membership->fetchColumn() === 'owner', 'the creator is automatically a group member');
    checkError(function () use ($database, $group) { createStudyGroupRecord($database, $group); }, 400, 'A study group with this name already exists for this course');
    check(!$database->inTransaction(), 'the failed duplicate transaction has been rolled back');
    $beforeCreation->execute([$userId]);
    check((int) $beforeCreation->fetchColumn() === 1, 'duplicate creation leaves exactly one group');

    $privatePayload = array_merge($payload, ['group_name' => "$namePrefix Private", 'visibility' => 'private', 'description' => '0', 'meeting_date' => '2026-10-05', 'start_time' => '19:00']);
    $privateId = createStudyGroupRecord($database, validateStudyGroup($privatePayload, $userId));
    $createdGroupIds[] = $privateId;
    $findGroup->execute([$privateId]);
    $privateRow = $findGroup->fetch();
    check($privateRow['description'] === '0' && $privateRow['meeting_date'] === '2026-10-05' && substr($privateRow['start_time'], 0, 5) === '19:00', 'optional session details are saved');
    $ownerGroups = array_column(listStudyGroupRecords($database, $userId), 'group_id');
    $otherGroups = array_column(listStudyGroupRecords($database, $otherUserId), 'group_id');
    $publicGroups = array_column(listStudyGroupRecords($database, null), 'group_id');
    check(in_array($privateId, $ownerGroups, true) && !in_array($privateId, $otherGroups, true) && !in_array($privateId, $publicGroups, true), 'private groups are visible only to their creator or members');
    check(in_array($groupId, $publicGroups, true), 'public groups appear in the group list');
    echo "Completed $checks database integration checks.\n";
} catch (Throwable $error) {
    fwrite(STDERR, $error->getMessage() . "\n");
    $failed = true;
} finally {
    if ($database !== null) {
        if ($database->inTransaction()) $database->rollBack();
        foreach ($createdGroupIds as $createdId) {
            $cleanupGroup = $database->prepare('DELETE FROM study_groups WHERE group_id = ? AND created_by = ?');
            $cleanupGroup->execute([$createdId, $userId]);
        }
        foreach ($createdTokenHashes as $createdHash) {
            $cleanupToken = $database->prepare('DELETE FROM study_group_auth_tokens WHERE token_hash = ? AND user_id = ?');
            $cleanupToken->execute([$createdHash, $userId]);
        }
    }
}
exit($failed ? 1 : 0);
