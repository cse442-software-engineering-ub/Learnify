<?php
declare(strict_types=1);

require_once __DIR__ . '/study_group_service.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function studyGroupResponse(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($method === 'POST' ? 'create' : 'list');
if (($action === 'create' && $method !== 'POST') || ($action === 'list' && $method !== 'GET')) {
    header('Allow: ' . ($action === 'create' ? 'POST' : 'GET'));
    studyGroupResponse(['error' => 'Method not allowed'], 405);
}
if (!in_array($action, ['create', 'list'], true)) {
    studyGroupResponse(['error' => 'Not found'], 404);
}

try {
    session_start();
    // Missing credentials must return 401 even before opening a database connection.
    if ($action === 'create' && studyGroupToken() === '' && empty($_SESSION['user_id'])) {
        throw new StudyGroupError('Unauthorized', 401);
    }
    $database = studyGroupDatabase();
    $userId = studyGroupUser($database, $action === 'create');
    session_write_close();
    if ($action === 'list') {
        studyGroupResponse(['groups' => listStudyGroupRecords($database, $userId)]);
    }
    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($contentType !== 'application/json') {
        throw new StudyGroupError('Content-Type must be application/json', 415);
    }
    $body = file_get_contents('php://input', false, null, 0, 16385);
    if ($body === false || strlen($body) > 16384) {
        throw new StudyGroupError('Request body is too large', 413);
    }
    $payload = json_decode($body, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($payload) || substr(ltrim($body), 0, 1) !== '{') {
        throw new StudyGroupError('Request body must be a valid JSON object');
    }
    $group = validateStudyGroup($payload, $userId);
    $groupId = createStudyGroupRecord($database, $group);
    studyGroupResponse(['group_id' => $groupId]);
} catch (StudyGroupError $error) {
    studyGroupResponse(['error' => $error->getMessage()], $error->status);
} catch (Throwable $error) {
    error_log('Study group request failed: ' . $error->getMessage());
    studyGroupResponse(['error' => 'Study group service is unavailable'], 500);
}
