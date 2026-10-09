<?php
// Router for the local PHP development server, not required by Apache.
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if (preg_match('#/(?:db_config[^/]*|study_group_service|account_service|account_http|router)\.php$#', $path)) {
    http_response_code(403);
    exit;
}
if (preg_match('#/study-groups/create/?$#', $path) && !in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    $_GET['action'] = 'create';
    require __DIR__ . '/study_groups.php';
    exit;
}
if (preg_match('#/api/study_groups\.php$#', $path)) {
    require __DIR__ . '/study_groups.php';
    exit;
}
if (preg_match('#/api/(forgot_password|reset_password|login)\.php$#', $path, $matches)) {
    require __DIR__ . '/' . $matches[1] . '.php';
    exit;
}
$documentRoot = realpath($_SERVER['DOCUMENT_ROOT']);
$file = realpath($documentRoot . $path);
if ($file !== false && strpos($file, $documentRoot . DIRECTORY_SEPARATOR) === 0 && is_file($file)) {
    return false;
}
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    http_response_code(404);
    exit;
}
header('Content-Type: text/html; charset=utf-8');
readfile($documentRoot . '/index.html');
