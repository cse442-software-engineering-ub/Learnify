<?php
declare(strict_types=1);

const STUDY_GROUP_COURSES = ['CSE115', 'CSE116', 'CSE191', 'CSE220', 'CSE250', 'CSE312', 'CSE331', 'CSE341', 'CSE421', 'CSE442'];

class StudyGroupError extends RuntimeException
{
    public $status;

    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function studyGroupDatabase(): PDO
{
    $configPath = __DIR__ . '/db_config.php';
    if (is_file($configPath)) {
        require $configPath;
    }
    $host = getenv('DB_HOST') ?: ($dbHost ?? 'localhost');
    $name = getenv('DB_NAME') ?: ($dbName ?? '');
    $user = getenv('DB_USER') ?: ($dbUser ?? '');
    $password = getenv('DB_PASSWORD');
    if ($password === false) {
        $password = $dbPass ?? '';
    }
    if ($name === '' || $user === '') {
        throw new StudyGroupError('Study group service is not configured', 503);
    }
    $database = new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    // Account login stores expirations in UTC.
    $database->exec("SET time_zone = '+00:00'");
    return $database;
}

function studyGroupToken(): string
{
    return trim((string) ($_SERVER['HTTP_AUTH_TOKEN'] ?? ''));
}

function studyGroupUser(PDO $database, bool $required = true): ?int
{
    $token = studyGroupToken();
    if ($token !== '') {
        if (strlen($token) > 256) {
            throw new StudyGroupError('Unauthorized', 401);
        }
        $statement = $database->prepare(
            'SELECT user_id FROM study_group_auth_tokens WHERE token_hash = ? AND expires_at > CURRENT_TIMESTAMP'
        );
        $statement->execute([hash('sha256', $token)]);
        $userId = $statement->fetchColumn();
        if ($userId === false) {
            throw new StudyGroupError('Unauthorized', 401);
        }
        return (int) $userId;
    }
    // A server-side login may also establish this session value.
    $sessionUser = filter_var($_SESSION['user_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($sessionUser !== false) {
        return $sessionUser;
    }
    if ($required) {
        throw new StudyGroupError('Unauthorized', 401);
    }
    return null;
}

function studyGroupText(array $payload, string $key, int $maximum, string $label): string
{
    if (isset($payload[$key]) && !is_string($payload[$key])) {
        throw new StudyGroupError("$label must be text");
    }
    $value = $payload[$key] ?? '';
    if (preg_match('//u', $value) !== 1) {
        throw new StudyGroupError("$label contains invalid text");
    }
    $value = preg_replace('/^\s+|\s+$/u', '', $value);
    if (preg_match_all('/./us', $value) > $maximum) {
        throw new StudyGroupError("$label must be $maximum characters or fewer");
    }
    return $value;
}

function validateStudyGroup(array $payload, int $userId): array
{
    if (array_key_exists('user_id', $payload) && (!is_int($payload['user_id']) || $payload['user_id'] !== $userId)) {
        throw new StudyGroupError('User ID does not match the authenticated user', 403);
    }
    $name = studyGroupText($payload, 'group_name', 120, 'Group name');
    if ($name === '') {
        throw new StudyGroupError('Group name is required');
    }
    $course = studyGroupText($payload, 'course_code', 16, 'Course selection');
    if ($course === '') {
        throw new StudyGroupError('Course selection is required');
    }
    if (!in_array($course, STUDY_GROUP_COURSES, true)) {
        throw new StudyGroupError('Please select a valid class');
    }
    $size = $payload['group_size'] ?? null;
    if (!is_int($size) || $size < 2 || $size > 100) {
        throw new StudyGroupError('Group size must be a whole number between 2 and 100');
    }
    $description = studyGroupText($payload, 'description', 2000, 'Description');
    $location = studyGroupText($payload, 'location', 500, 'Location');
    $date = studyGroupText($payload, 'meeting_date', 10, 'Meeting date');
    if ($date !== '') {
        $parts = explode('-', $date);
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)
            || (int) $parts[0] < 1000
            || !checkdate((int) $parts[1], (int) $parts[2], (int) $parts[0])) {
            throw new StudyGroupError('Enter a valid meeting date');
        }
    }
    $time = studyGroupText($payload, 'start_time', 5, 'Start time');
    if ($time !== '' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)) {
        throw new StudyGroupError('Enter a valid start time');
    }
    $visibility = $payload['visibility'] ?? 'public';
    if (!in_array($visibility, ['public', 'private'], true)) {
        throw new StudyGroupError('Select a valid group visibility');
    }
    return [
        'created_by' => $userId, 'group_name' => $name, 'course_code' => $course, 'group_size' => $size,
        'description' => $description === '' ? null : $description, 'meeting_date' => $date === '' ? null : $date,
        'start_time' => $time === '' ? null : $time, 'location' => $location === '' ? null : $location, 'visibility' => $visibility,
    ];
}

function createStudyGroupRecord(PDO $database, array $group): int
{
    $database->beginTransaction();
    try {
        // The unique database key also prevents concurrent duplicate requests.
        $statement = $database->prepare(
            'INSERT INTO study_groups (created_by, group_name, course_code, group_size, description, meeting_date, start_time, location, visibility)
             VALUES (:created_by, :group_name, :course_code, :group_size, :description, :meeting_date, :start_time, :location, :visibility)'
        );
        $statement->execute($group);
        $groupId = (int) $database->lastInsertId();
        $membership = $database->prepare("INSERT INTO group_memberships (group_id, user_id, role) VALUES (?, ?, 'owner')");
        $membership->execute([$groupId, $group['created_by']]);
        $database->commit();
        return $groupId;
    } catch (Throwable $error) {
        if ($database->inTransaction()) {
            $database->rollBack();
        }
        if ($error instanceof PDOException && ($error->errorInfo[1] ?? null) === 1062) {
            throw new StudyGroupError('A study group with this name already exists for this course');
        }
        throw $error;
    }
}

function listStudyGroupRecords(PDO $database, ?int $userId): array
{
    $statement = $database->prepare(
        "SELECT g.group_id, g.group_name, g.course_code, g.group_size, g.description,
                g.meeting_date, g.start_time, g.location, g.visibility, g.created_at,
                (SELECT COUNT(*) FROM group_memberships counts WHERE counts.group_id = g.group_id) AS member_count
         FROM study_groups g
         WHERE g.visibility = 'public' OR g.created_by = ?
               OR EXISTS (SELECT 1 FROM group_memberships members WHERE members.group_id = g.group_id AND members.user_id = ?)
         ORDER BY g.created_at DESC, g.group_id DESC
         LIMIT 100"
    );
    $statement->execute([$userId ?? 0, $userId ?? 0]);
    $groups = $statement->fetchAll();
    foreach ($groups as &$group) {
        $group['group_id'] = (int) $group['group_id'];
        $group['group_size'] = (int) $group['group_size'];
        $group['member_count'] = (int) $group['member_count'];
    }
    unset($group);
    return $groups;
}
