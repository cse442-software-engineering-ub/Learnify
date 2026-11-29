<?php
// -----------------------------------------------------------------------------
// PATCH api/patch_user_info.php
//
// Updates the authenticated user's first_name, last_name, email, and username
// from one JSON object in a single transaction. Every supplied field is
// validated before anything is written, omitted fields are preserved, and {}
// or unchanged values are successful no-ops. The account is always the one
// that owns the auth token; query parameters are never read.
// -----------------------------------------------------------------------------

// Never let PHP warnings or notices leak into the JSON response body.
ini_set('display_errors', '0');

header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
// Responses contain the user's email address.
header("Cache-Control: no-store");

const FIELD_LABELS = [
    'first_name' => 'First name',
    'last_name'  => 'Last name',
    'email'      => 'Email',
    'username'   => 'Username',
];
const NAME_MAX_CHARS     = 50;
const USERNAME_MAX_CHARS = 20;
const EMAIL_MAX_BYTES    = 254;

// C0 controls, DEL, C1 controls, U+200B ZERO WIDTH SPACE, and every
// Bidi_Control code point (ALM, LRM, RLM, LRE..RLO, LRI..PDI).
const PROHIBITED_CHARACTERS = '/[\x{0000}-\x{001F}\x{007F}-\x{009F}\x{061C}\x{200B}\x{200E}\x{200F}\x{202A}-\x{202E}\x{2066}-\x{2069}]/u';

const INVALID_FIELDS_MESSAGE = 'Fix the highlighted fields before saving changes.';
const CONFLICT_MESSAGE       = 'Account information conflicts with another account.';
const UNAUTHENTICATED        = ['message' => 'User not authenticated.'];

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------
function respond($status, array $payload)
{
    http_response_code($status);
    echo json_encode(
        $payload,
        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit();
}

// The auth_token cookie, falling back to an auth_token request header.
function readAuthToken()
{
    $token = $_COOKIE['auth_token'] ?? null;
    if (is_string($token) && $token !== '') {
        return $token;
    }
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    foreach ($headers as $name => $value) {
        if (strcasecmp($name, 'auth_token') === 0 && is_string($value) && $value !== '') {
            return $value;
        }
    }
    return null;
}

function connectToDatabase()
{
    $configFile = __DIR__ . '/db_config.php';
    if (!is_file($configFile)) {
        throw new RuntimeException('Missing api/db_config.php.');
    }
    require $configFile;

    return new PDO("mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4", $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
}

// Returns [normalizedValue, null] when valid or [null, errorMessage] when not.
// Checks run in priority order: type, prohibited controls, required/length, format.
function validateField($field, $value)
{
    $label = FIELD_LABELS[$field];

    if (!is_string($value)) {
        return [null, "{$label} must be a string."];
    }

    // Trim surrounding spaces (any Unicode space separator, including U+00A0).
    $value = preg_replace('/^\p{Zs}+|\p{Zs}+$/u', '', $value);

    if ($field === 'email') {
        if ($value === '') {
            return [null, 'Email is required.'];
        }
        if (strlen($value) > EMAIL_MAX_BYTES) {
            return [null, 'Email must be ' . EMAIL_MAX_BYTES . ' bytes or fewer.'];
        }
        // Same check login.php applies, so a saved email can always be used to sign in.
        if (filter_var($value, FILTER_VALIDATE_EMAIL) === false) {
            return [null, 'Please enter a valid email address.'];
        }
        return [$value, null];
    }

    if (preg_match(PROHIBITED_CHARACTERS, $value)) {
        return [null, "{$label} cannot contain invisible control characters."];
    }
    if ($value === '' && $field !== 'last_name') {
        return [null, "{$label} is required."];
    }
    $maxChars = $field === 'username' ? USERNAME_MAX_CHARS : NAME_MAX_CHARS;
    if (mb_strlen($value, 'UTF-8') > $maxChars) {
        return [null, "{$label} must be {$maxChars} characters or fewer."];
    }
    return [$value, null];
}

function fetchAccount(PDO $pdo, $userId, $lockForUpdate)
{
    $stmt = $pdo->prepare("
        SELECT
            u.user_id,
            u.role,
            u.username,
            u.email,
            ui.user_id AS profile_user_id,
            ui.first_name,
            ui.last_name,
            ui.pronouns,
            ui.university
        FROM `user` u
        LEFT JOIN `user_info` ui ON ui.user_id = u.user_id
        WHERE u.user_id = :user_id" . ($lockForUpdate ? ' FOR UPDATE' : ''));
    $stmt->execute([':user_id' => $userId]);
    $account = $stmt->fetch();
    return $account === false ? null : $account;
}

// Same shape as get_user_info.php for the signed-in user.
function formatUserInfo(array $account)
{
    return [
        'user_id'    => (int)$account['user_id'],
        'role'       => (string)$account['role'],
        'first_name' => (string)($account['first_name'] ?? ''),
        'last_name'  => (string)($account['last_name'] ?? ''),
        'pronouns'   => (string)($account['pronouns'] ?? ''),
        'university' => (string)($account['university'] ?? ''),
        'username'   => (string)$account['username'],
        'email'      => (string)$account['email'],
    ];
}

// Supplied email/username values that already belong to a different account.
function findConflicts(PDO $pdo, $userId, array $updates)
{
    $messages = ['email' => 'Email already in use.', 'username' => 'Username already in use.'];
    $conflicts = [];
    foreach ($messages as $column => $message) {
        if (!array_key_exists($column, $updates)) {
            continue;
        }
        $stmt = $pdo->prepare("SELECT 1 FROM `user` WHERE `{$column}` = :value AND user_id <> :user_id LIMIT 1");
        $stmt->execute([':value' => $updates[$column], ':user_id' => $userId]);
        if ($stmt->fetchColumn() !== false) {
            $conflicts[$column] = $message;
        }
    }
    return $conflicts;
}

// $columns keys come only from the fixed field whitelist, never from raw input.
function updateColumns(PDO $pdo, $table, $userId, array $columns)
{
    $assignments = [];
    $params = [':user_id' => $userId];
    foreach ($columns as $column => $value) {
        $assignments[] = "`{$column}` = :{$column}";
        $params[":{$column}"] = $value;
    }
    $stmt = $pdo->prepare("UPDATE `{$table}` SET " . implode(', ', $assignments) . ' WHERE user_id = :user_id');
    $stmt->execute($params);
}

function rollBackQuietly($pdo)
{
    try {
        if ($pdo instanceof PDO && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
    } catch (Throwable $ignored) {
    }
}

// -----------------------------------------------------------------------------
// 1. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'PATCH') {
    header('Allow: PATCH');
    respond(405, ['message' => 'Method not allowed. Only PATCH requests are accepted.']);
}

$authToken = readAuthToken();
if ($authToken === null) {
    respond(401, UNAUTHENTICATED);
}

$pdo = null;
try {
    // -------------------------------------------------------------------------
    // 2. AUTHENTICATION
    // -------------------------------------------------------------------------
    $pdo = connectToDatabase();

    $authStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $authStmt->execute([':token' => $authToken]);
    $userId = $authStmt->fetchColumn();
    if ($userId === false) {
        respond(401, UNAUTHENTICATED);
    }
    $userId = (int)$userId;

    // -------------------------------------------------------------------------
    // 3. CONTENT-TYPE & JSON BODY
    // -------------------------------------------------------------------------
    $contentType = $_SERVER['CONTENT_TYPE'] ?? ($_SERVER['HTTP_CONTENT_TYPE'] ?? '');
    $mediaType = strtolower(trim(explode(';', (string)$contentType, 2)[0]));
    if ($mediaType !== 'application/json') {
        respond(415, ['message' => 'Content-Type must be application/json.']);
    }

    $rawBody = file_get_contents('php://input');
    try {
        // Decode objects as stdClass so {} and [] stay distinguishable.
        $body = json_decode($rawBody === false ? '' : $rawBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        respond(400, ['message' => 'Invalid JSON request body.']);
    }
    if (!($body instanceof stdClass)) {
        respond(400, ['message' => 'Request body must be a JSON object.']);
    }

    // -------------------------------------------------------------------------
    // 4. VALIDATE EVERY SUPPLIED FIELD BEFORE WRITING ANYTHING
    // -------------------------------------------------------------------------
    $unsupported = [];
    $fieldErrors = [];
    $updates = [];
    foreach (get_object_vars($body) as $field => $value) {
        $field = (string)$field;
        if (!array_key_exists($field, FIELD_LABELS)) {
            $unsupported[$field] = 'This field cannot be updated.';
            continue;
        }
        list($normalized, $error) = validateField($field, $value);
        if ($error !== null) {
            $fieldErrors[$field] = $error;
        } else {
            $updates[$field] = $normalized;
        }
    }

    // (object) keeps numeric keys such as {"0": ...} encoded as a JSON object.
    if ($unsupported) {
        respond(400, ['message' => 'Unsupported account fields.', 'errors' => (object)$unsupported]);
    }
    if ($fieldErrors) {
        respond(400, ['message' => INVALID_FIELDS_MESSAGE, 'errors' => (object)$fieldErrors]);
    }

    // -------------------------------------------------------------------------
    // 5. APPLY ALL CHANGES IN ONE TRANSACTION
    // -------------------------------------------------------------------------
    $pdo->beginTransaction();

    $account = fetchAccount($pdo, $userId, true);
    if ($account === null) {
        rollBackQuietly($pdo);
        respond(401, UNAUTHENTICATED);
    }

    $conflicts = findConflicts($pdo, $userId, $updates);
    if ($conflicts) {
        rollBackQuietly($pdo);
        respond(409, ['message' => CONFLICT_MESSAGE, 'errors' => $conflicts]);
    }

    try {
        $accountColumns = array_intersect_key($updates, ['username' => true, 'email' => true]);
        if ($accountColumns) {
            updateColumns($pdo, 'user', $userId, $accountColumns);
        }

        $profileColumns = array_intersect_key($updates, ['first_name' => true, 'last_name' => true]);
        // An empty last name is stored as NULL, like a freshly signed-up account.
        if (array_key_exists('last_name', $profileColumns) && $profileColumns['last_name'] === '') {
            $profileColumns['last_name'] = null;
        }

        if ($profileColumns && $account['profile_user_id'] !== null) {
            updateColumns($pdo, 'user_info', $userId, $profileColumns);
        } elseif ($profileColumns) {
            // Older accounts may lack a user_info row. Create it, defaulting the
            // required first name to the username the same way sign-up does.
            $insertStmt = $pdo->prepare("
                INSERT INTO `user_info` (user_id, first_name, last_name)
                VALUES (:user_id, :first_name, :last_name)
            ");
            $insertStmt->execute([
                ':user_id'    => $userId,
                ':first_name' => $profileColumns['first_name'] ?? ($updates['username'] ?? $account['username']),
                ':last_name'  => $profileColumns['last_name'] ?? null,
            ]);
        }
    } catch (PDOException $e) {
        // MySQL 1062 = duplicate key: another request claimed the email or
        // username after the conflict check above.
        if ((int)($e->errorInfo[1] ?? 0) !== 1062) {
            throw $e;
        }
        rollBackQuietly($pdo);
        $conflicts = findConflicts($pdo, $userId, $updates);
        if (!$conflicts) {
            throw $e;
        }
        respond(409, ['message' => CONFLICT_MESSAGE, 'errors' => $conflicts]);
    }

    $account = fetchAccount($pdo, $userId, false);
    $pdo->commit();

    respond(200, [
        'message'   => 'Account information updated successfully.',
        'user_info' => formatUserInfo($account),
    ]);

} catch (Throwable $e) {
    rollBackQuietly($pdo);
    error_log('patch_user_info.php: ' . $e->getMessage());
    respond(500, ['message' => 'Unable to update account information.']);
}
