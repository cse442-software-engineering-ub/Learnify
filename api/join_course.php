<?php
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['error' => 'Method not allowed']);
}

$authToken = $_COOKIE['auth_token'] ?? null;

if (!$authToken || trim($authToken) === '') {
    respond(401, ['error' => 'User not authorized']);
}

$input = json_decode(file_get_contents('php://input'), true);

if (!is_array($input)) {
    respond(400, ['error' => 'Invalid registration code']);
}

$inviteCode = $input['invite_code'] ?? null;

if (!is_string($inviteCode) && !is_int($inviteCode)) {
    respond(400, ['error' => 'Invalid registration code']);
}

$inviteCode = trim((string)$inviteCode);

if (!preg_match('/^[0-9]{1,10}$/', $inviteCode)
    || (float)$inviteCode > 2147483647) {
    respond(400, ['error' => 'Invalid registration code']);
}

$configFile = __DIR__ . '/db_config.php';

if (!file_exists($configFile)) {
    respond(500, ['error' => 'Database configuration missing']);
}

require_once $configFile;

if (!isset($dbHost, $dbName, $dbUser, $dbPass)) {
    respond(500, ['error' => 'Database configuration missing']);
}

try {
    $pdo = new PDO(
        "mysql:host=$dbHost;dbname=$dbName;charset=utf8mb4",
        $dbUser,
        $dbPass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]
    );

    $userStmt = $pdo->prepare(
        "SELECT user_id, role FROM `user` WHERE auth_token = :token"
    );
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        respond(401, ['error' => 'User not authorized']);
    }

    if (strtolower($user['role']) !== 'student') {
        respond(403, ['error' => 'User not authorized']);
    }

    $userId = (int)$user['user_id'];

    $pdo->beginTransaction();

    // Check all matching invitations before making changes.
    $stmt = $pdo->prepare(
        "SELECT course_id, user_id, is_enrolled
         FROM course_enrollment
         WHERE invite_code = :code
         FOR UPDATE"
    );
    $stmt->execute([':code' => $inviteCode]);
    $matches = $stmt->fetchAll();

    if (count($matches) === 0) {
        $pdo->rollBack();
        respond(400, ['error' => 'Invalid registration code']);
    }

    // Do not accept ambiguous invite codes.
    if (count($matches) !== 1) {
        $pdo->rollBack();
        respond(409, ['error' => 'Registration code conflict']);
    }

    $enrollment = $matches[0];

    if ((int)$enrollment['user_id'] !== $userId) {
        $pdo->rollBack();
        respond(403, [
            'error' => 'Registration code is not assigned to your account'
        ]);
    }

    if ((int)$enrollment['is_enrolled'] === 1) {
        $pdo->rollBack();
        respond(409, ['error' => 'Already enrolled in this course']);
    }

    $courseId = (int)$enrollment['course_id'];

    $updateStmt = $pdo->prepare(
        "UPDATE course_enrollment
         SET is_enrolled = 1
         WHERE course_id = :course_id
           AND user_id = :user_id
           AND invite_code = :invite_code
           AND is_enrolled = 0"
    );

    $updateStmt->execute([
        ':course_id' => $courseId,
        ':user_id' => $userId,
        ':invite_code' => $inviteCode
    ]);

    if ($updateStmt->rowCount() !== 1) {
        $pdo->rollBack();
        respond(409, ['error' => 'Course registration could not be completed']);
    }

    $pdo->commit();

    respond(200, [
        'message' => 'Successfully joined course',
        'course_id' => $courseId
    ]);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    respond(500, ['error' => 'Database error encountered']);
}
