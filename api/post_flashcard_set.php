<?php
/**
 * POST /api/post_flashcard_set.php
 * Creates a flashcard set and all of its cards atomically.
 *
 * Request: {"title":"...", "description":"..." (optional),
 *           "cards":[{"question":"...", "answer":"..."}, ...]}
 * Auth: existing auth_token cookie, verified against the user table.
 *
 * Requires the UPDATED flash_card_set / flash_card schema. The legacy
 * flash_card(author_id) schema in research/Create_DB.sql is not compatible.
 */

declare(strict_types=1);

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & SESSION
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block"); // Legacy header used by other Learnify endpoints
header("Cache-Control: no-store");

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// RESPONSE & VALIDATION HELPER FUNCTIONS
// -----------------------------------------------------------------------------
function respond(int $status, array $body)
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fieldLength(string $value): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value, 'UTF-8');
    }

    // Unicode code-point count when mbstring is not installed.
    $count = preg_match_all('/[\s\S]/u', $value);
    return $count === false ? strlen($value) : $count;
}

function isListArray(array $value): bool
{
    $expected = 0;
    foreach ($value as $key => $_unused) {
        if ($key !== $expected++) {
            return false;
        }
    }
    return true;
}

function validationFailed(array $errors)
{
    respond(400, [
        'message' => 'Fix the highlighted fields before creating the flashcard set.',
        'errors' => $errors,
    ]);
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, ['message' => 'Method not allowed. Only POST requests are accepted.']);
}

// -----------------------------------------------------------------------------
// 3. REQUEST CONTENT TYPE & CROSS-SITE PROTECTION
// -----------------------------------------------------------------------------
// This is a JSON API, not a form endpoint. Restricting browser requests to
// application/json helps prevent basic cross-site form submission attacks.
$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if ($contentType !== 'application/json') {
    respond(415, ['message' => 'Content-Type must be application/json.']);
}

// Reject browser requests explicitly identified as cross-site. The existing
// login uses a SameSite=Lax cookie; keep that defense in place too.
$fetchSite = strtolower($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '');
if ($fetchSite === 'cross-site') {
    respond(403, ['message' => 'Cross-site requests are not allowed.']);
}

// Same-origin validation for browser POSTs with an Origin header. API calls
// from Postman normally have no Origin header and continue to work.
if (isset($_SERVER['HTTP_ORIGIN'])) {
    $origin = parse_url($_SERVER['HTTP_ORIGIN']);
    $requestHost = strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]);
    $originHost = is_array($origin) ? strtolower($origin['host'] ?? '') : '';
    $originScheme = is_array($origin) ? strtolower($origin['scheme'] ?? '') : '';
    $requestScheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    if ($originHost === '' || $originHost !== $requestHost || $originScheme !== $requestScheme) {
        respond(403, ['message' => 'Cross-site requests are not allowed.']);
    }
}

// -----------------------------------------------------------------------------
// 4. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;
if (!is_string($authToken) || trim($authToken) === '') {
    respond(401, ['message' => 'User not authenticated.']);
}

// -----------------------------------------------------------------------------
// 5. READ & PARSE JSON REQUEST BODY
// -----------------------------------------------------------------------------
// Avoid accepting an unbounded request payload. 4 MB comfortably fits 1000
// max-length cards even when non-ASCII text is sent as \uXXXX escapes.
$rawBody = file_get_contents('php://input');
if ($rawBody === false || strlen($rawBody) > 4 * 1024 * 1024) {
    respond(413, ['message' => 'Request body is too large.']);
}

try {
    $decoded = json_decode($rawBody, false, 32, JSON_THROW_ON_ERROR);
} catch (JsonException $e) {
    respond(400, ['message' => 'Invalid JSON request body.']);
}
if (!($decoded instanceof stdClass)) {
    respond(400, ['message' => 'Invalid JSON request body.']);
}
$input = json_decode($rawBody, true, 32, JSON_THROW_ON_ERROR);

// -----------------------------------------------------------------------------
// 6. INPUT VALIDATION (TITLE, DESCRIPTION & FLASHCARDS)
// -----------------------------------------------------------------------------
$errors = [];

$titleRaw = $input['title'] ?? null;
$title = is_string($titleRaw) ? trim($titleRaw) : '';
if ($title === '') {
    $errors['title'] = 'Title is required.';
} elseif (fieldLength($title) > 100) {
    $errors['title'] = 'Title cannot exceed 100 characters.';
}

$descriptionRaw = $input['description'] ?? null;
$description = null;
if ($descriptionRaw !== null) {
    if (!is_string($descriptionRaw)) {
        $errors['description'] = 'Description must be a string.';
    } else {
        $description = trim($descriptionRaw);
        if ($description === '') {
            $description = null;
        } elseif (fieldLength($description) > 300) {
            $errors['description'] = 'Description cannot exceed 300 characters.';
        }
    }
}

$cardsRaw = $input['cards'] ?? null;
$cards = [];
if (!is_array($cardsRaw) || !isListArray($cardsRaw) || count($cardsRaw) === 0) {
    $errors['cards'] = 'At least one completed flashcard is required.';
} elseif (count($cardsRaw) > 1000) {
    $errors['cards'] = 'A set cannot contain more than 1000 cards.';
} else {
    foreach ($cardsRaw as $index => $card) {
        if (!is_array($card) || isListArray($card)) {
            $errors["cards.$index.question"] = 'Enter a question.';
            $errors["cards.$index.answer"] = 'Enter an answer.';
            continue;
        }
        $questionRaw = $card['question'] ?? null;
        $answerRaw = $card['answer'] ?? null;
        $question = is_string($questionRaw) ? trim($questionRaw) : '';
        $answer = is_string($answerRaw) ? trim($answerRaw) : '';

        if ($question === '') {
            $errors["cards.$index.question"] = 'Enter a question.';
        } elseif (fieldLength($question) > 150) {
            $errors["cards.$index.question"] = 'Question cannot exceed 150 characters.';
        }
        if ($answer === '') {
            $errors["cards.$index.answer"] = 'Enter an answer.';
        } elseif (fieldLength($answer) > 150) {
            $errors["cards.$index.answer"] = 'Answer cannot exceed 150 characters.';
        }

        $cards[] = ['question' => $question, 'answer' => $answer];
    }
}

if ($errors !== []) {
    validationFailed($errors);
}

// -----------------------------------------------------------------------------
// 7. DATABASE CONNECTION & AUTHENTICATION VERIFICATION
// -----------------------------------------------------------------------------
// Match the rest of Learnify: load non-committed db_config.php, which sets
// $dbHost, $dbName, $dbUser, and $dbPass. Environment variables also work.
$configFile = __DIR__ . '/db_config.php';
if (is_file($configFile)) {
    require $configFile;
}
$host = $dbHost ?? getenv('DB_HOST');
$name = $dbName ?? getenv('DB_NAME');
$user = $dbUser ?? getenv('DB_USER');
$pass = $dbPass ?? getenv('DB_PASS');

if (!is_string($host) || $host === '' || !is_string($name) || $name === '' ||
    !is_string($user) || $user === '' || !is_string($pass)) {
    error_log('Flashcard endpoint: database configuration is missing.');
    respond(500, ['message' => 'Server configuration error.']);
}

$pdo = null;
try {
    $pdo = new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $userStmt = $pdo->prepare('SELECT user_id FROM `user` WHERE auth_token = :token LIMIT 1');
    $userStmt->execute([':token' => $authToken]);
    $authenticatedUser = $userStmt->fetch();
    if (!$authenticatedUser) {
        respond(401, ['message' => 'User not authenticated.']);
    }
    $authorId = (int)$authenticatedUser['user_id'];

    // -------------------------------------------------------------------------
    // 8. INSERT FLASHCARD SET & CARDS (DATABASE TRANSACTION)
    // -------------------------------------------------------------------------
    // Either all cards and their parent set commit or none do.
    $pdo->beginTransaction();

    $setStmt = $pdo->prepare(
        'INSERT INTO `flash_card_set` (`author_id`, `title`, `description`) '
        . 'VALUES (:author_id, :title, :description)'
    );
    $setStmt->execute([
        ':author_id' => $authorId,
        ':title' => $title,
        ':description' => $description,
    ]);
    $setId = (int)$pdo->lastInsertId();

    $cardStmt = $pdo->prepare(
        'INSERT INTO `flash_card` (`set_id`, `created_at`, `question`, `answer`) '
        . 'VALUES (:set_id, :created_at, :question, :answer)'
    );
    $createdAt = date('Y-m-d H:i:s');
    foreach ($cards as $card) {
        $cardStmt->execute([
            ':set_id' => $setId,
            ':created_at' => $createdAt,
            ':question' => $card['question'],
            ':answer' => $card['answer'],
        ]);
    }

    $pdo->commit();

    // -------------------------------------------------------------------------
    // 9. SUCCESS RESPONSE
    // -------------------------------------------------------------------------
    respond(201, [
        'message' => 'Flashcard set created successfully.',
        'set_id' => $setId,
        'cards_created' => count($cards),
    ]);
} catch (Throwable $e) {
    // -------------------------------------------------------------------------
    // 10. DATABASE ERROR HANDLING & TRANSACTION ROLLBACK
    // -------------------------------------------------------------------------
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Flashcard endpoint failure: ' . $e->getMessage());
    respond(500, ['message' => 'Unable to create flashcard set.']);
}