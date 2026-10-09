<?php
declare(strict_types=1);
require_once __DIR__ . '/account_service.php';

function accountResponse(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function accountPayload(): array
{
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) throw new AccountError('Request body is too large', 413);
    $type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($type === 'application/json') {
        $body = file_get_contents('php://input', false, null, 0, 16385);
        if ($body === false || strlen($body) > 16384) throw new AccountError('Request body is too large', 413);
        $payload = json_decode($body, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($payload) || substr(ltrim($body), 0, 1) !== '{') {
            throw new AccountError('Request body must be a valid JSON object');
        }
        return $payload;
    }
    if (!in_array($type, ['', 'application/x-www-form-urlencoded', 'multipart/form-data'], true)) {
        throw new AccountError('Use JSON or form data', 415);
    }
    // POST Params work; body values win, including explicitly empty values.
    return array_replace($_GET, $_POST);
}

function handleAccountRequest(string $operation): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        accountResponse(['Error' => 'Method not allowed'], 405);
    }
    try {
        $payload = accountPayload();
        if ($operation === 'forgot' && (array_key_exists('reset_token', $payload) || array_key_exists('password', $payload))) {
            $operation = 'reset';
        }
        if ($operation === 'reset') {
            $token = accountResetToken($payload);
            $password = accountPassword($payload);
        } else {
            $email = accountEmail($payload);
            if ($operation === 'login') $password = accountPassword($payload, false);
        }
        $database = accountDatabase();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        accountRateLimit($database, "$operation-ip", $ip, $operation === 'forgot' ? 30 : 60);
        if ($operation !== 'reset') accountRateLimit($database, "$operation-email", $email, $operation === 'forgot' ? 5 : 20);
        if ($operation === 'forgot') accountResponse(requestAccountPasswordReset($database, $email));
        if ($operation === 'reset') accountResponse(changeAccountPassword($database, $token, $password));
        accountResponse(loginAccount($database, $email, $password));
    } catch (AccountError $error) {
        if ($error->status === 429) header('Retry-After: 900');
        accountResponse(['Error' => $error->getMessage()], $error->status);
    } catch (Throwable $error) {
        // Never log passwords, tokens or database credentials.
        error_log('Account request failed: ' . get_class($error));
        accountResponse(['Error' => 'Account service is unavailable'], 500);
    }
}
