<?php
/**
 * GET /api/get_flashcard_set.php?set_id=<positive integer>
 * Returns one flashcard set and all of its cards in ascending card_id order.
 *
 * Authentication: auth_token cookie, verified against the user table.
 * Any authenticated user may view a set; editing/deleting permissions are
 * enforced separately by mutation endpoints.
 *
 * Response: {"set_id":1,"title":"...","description":null,
 *            "created_at":"YYYY-MM-DD HH:MM:SS",
 *            "author":{"user_id":1,"username":"..."},
 *            "cards":[{"card_id":1,"question":"...","answer":"..."}]}
 *
 * Requires the updated flash_card_set (set_id, author_id, title, description,
 * created_at), flash_card (card_id, set_id, created_at, question, answer) and
 * user (user_id, username) for the creator's public identity.
 */

declare(strict_types=1);

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & SESSION
// -----------------------------------------------------------------------------
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('X-XSS-Protection: 1; mode=block'); // Consistent with existing Learnify APIs
header('Cache-Control: no-store');

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

function flashcardDetailRespond(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    flashcardDetailRespond(405, [
        'message' => 'Method not allowed. Only GET requests are accepted.'
    ]);
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION COOKIE CHECK
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;
if (!is_string($authToken) || trim($authToken) === '' || strlen($authToken) > 64) {
    flashcardDetailRespond(401, ['message' => 'User not authenticated.']);
}

// -----------------------------------------------------------------------------
// 4. DATABASE CONFIGURATION
// -----------------------------------------------------------------------------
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
    error_log('Flashcard detail endpoint: database configuration is missing.');
    flashcardDetailRespond(500, ['message' => 'Server configuration error.']);
}

try {
    // -------------------------------------------------------------------------
    // 5. DATABASE CONNECTION & AUTHENTICATION VERIFICATION
    // -------------------------------------------------------------------------
    $pdo = new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);

    $userStmt = $pdo->prepare(
        'SELECT user_id FROM `user` WHERE auth_token = :token LIMIT 1'
    );
    $userStmt->execute([':token' => $authToken]);
    if (!$userStmt->fetch()) {
        flashcardDetailRespond(401, ['message' => 'User not authenticated.']);
    }

    // -------------------------------------------------------------------------
    // 6. VALIDATE REQUIRED SET ID (SIGNED MYSQL INT, NOT SQL TEXT)
    // -------------------------------------------------------------------------
    $rawSetId = $_GET['set_id'] ?? null;
    if ($rawSetId === null || (is_string($rawSetId) && trim($rawSetId) === '')) {
        flashcardDetailRespond(400, ['message' => 'Flashcard set ID is required.']);
    }

    // Reject arrays, negative numbers, zero, decimals, SQL fragments and
    // values outside a signed MySQL INT (1 through 2147483647).
    if (!is_string($rawSetId) || preg_match('/\A[1-9][0-9]*\z/', $rawSetId) !== 1) {
        flashcardDetailRespond(400, ['message' => 'Invalid flashcard set ID.']);
    }

    $setId = filter_var($rawSetId, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 2147483647]
    ]);
    if ($setId === false) {
        flashcardDetailRespond(400, ['message' => 'Invalid flashcard set ID.']);
    }

    // -------------------------------------------------------------------------
    // 7. FETCH SET METADATA & AUTHOR INFO
    // -------------------------------------------------------------------------
    // No author_id filter: any authenticated student can view an existing set.
    // Only the author's user_id and username are selected; no email, token,
    // password or profile fields are exposed.
    $setStmt = $pdo->prepare(
        'SELECT s.set_id, s.title, s.description, s.created_at, '
        . 's.author_id, u.username AS author_username '
        . 'FROM `flash_card_set` s '
        . 'INNER JOIN `user` u ON u.user_id = s.author_id '
        . 'WHERE s.set_id = :set_id LIMIT 1'
    );
    $setStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $setStmt->execute();
    $set = $setStmt->fetch();

    if (!$set) {
        flashcardDetailRespond(404, ['message' => 'Flashcard set not found.']);
    }

    // -------------------------------------------------------------------------
    // 8. FETCH ASSOCIATED CARDS IN STABLE ORDER
    // -------------------------------------------------------------------------
    $cardsStmt = $pdo->prepare(
        'SELECT card_id, question, answer FROM `flash_card` '
        . 'WHERE set_id = :set_id ORDER BY card_id ASC'
    );
    $cardsStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $cardsStmt->execute();

    $cards = [];
    foreach ($cardsStmt->fetchAll() as $row) {
        $cards[] = [
            'card_id' => (int)$row['card_id'],
            'question' => (string)$row['question'],
            'answer' => (string)$row['answer']
        ];
    }

    // -------------------------------------------------------------------------
    // 9. SUCCESS RESPONSE
    // -------------------------------------------------------------------------
    flashcardDetailRespond(200, [
        'set_id' => (int)$set['set_id'],
        'title' => (string)$set['title'],
        'description' => $set['description'] === null ? null : (string)$set['description'],
        'created_at' => (string)$set['created_at'],
        'author' => [
            'user_id' => (int)$set['author_id'],
            'username' => (string)$set['author_username']
        ],
        'cards' => $cards
    ]);
} catch (Throwable $e) {
    // Never return SQL errors, credentials, or authentication details to clients.
    error_log('Flashcard detail endpoint failure: ' . $e->getMessage());
    flashcardDetailRespond(500, ['message' => 'Unable to retrieve flashcard set.']);
}
