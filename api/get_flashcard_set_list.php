
<?php
/**
 * GET /api/get_flashcard_set_list.php
 * Returns the authenticated user's flashcard sets, newest first.
 *
 * Authentication: auth_token cookie (verified against the user table).
 * Response: {"flashcard_sets":[{"set_id":1,"title":"...",
 *           "description":null,"created_at":"YYYY-MM-DD HH:MM:SS"}]}
 *
 * Requires the updated flash_card_set table with columns:
 * set_id, author_id, title, description, created_at.
 */

declare(strict_types=1);

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & SESSION
// -----------------------------------------------------------------------------
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('X-XSS-Protection: 1; mode=block'); // Legacy header used by other Learnify endpoints
header('Cache-Control: no-store');

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// Return consistent JSON responses without exposing internal server details.
function flashcardListRespond(int $status, array $body): void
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
    flashcardListRespond(405, [
        'message' => 'Method not allowed. Only GET requests are accepted.'
    ]);
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if (!is_string($authToken) || trim($authToken) === '' || strlen($authToken) > 64) {
    flashcardListRespond(401, ['message' => 'User not authenticated.']);
}

// -----------------------------------------------------------------------------
// 4. DATABASE CONFIGURATION
// -----------------------------------------------------------------------------
// Load the same server-side config file used by other Learnify endpoints.
// Environment variables can be used instead; never hardcode credentials.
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
    error_log('Flashcard list endpoint: database configuration is missing.');
    flashcardListRespond(500, ['message' => 'Server configuration error.']);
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
    $authenticatedUser = $userStmt->fetch();

    if (!$authenticatedUser) {
        flashcardListRespond(401, ['message' => 'User not authenticated.']);
    }

    // -------------------------------------------------------------------------
    // 6. FETCH AUTHORED FLASHCARD SETS (NEWEST FIRST)
    // -------------------------------------------------------------------------
    // Only the authenticated user's ID controls the query. Incoming author_id
    // query parameters are intentionally ignored, preventing user spoofing.
    // Individual public sets can be retrieved through separate GET endpoints.
    $setStmt = $pdo->prepare(
        'SELECT set_id, title, description, created_at '
        . 'FROM `flash_card_set` '
        . 'WHERE author_id = :author_id '
        . 'ORDER BY created_at DESC, set_id DESC'
    );
    $setStmt->execute([':author_id' => (int)$authenticatedUser['user_id']]);

    $flashcardSets = [];
    foreach ($setStmt->fetchAll() as $row) {
        $flashcardSets[] = [
            'set_id' => (int)$row['set_id'],
            'title' => (string)$row['title'],
            'description' => $row['description'] === null ? null : (string)$row['description'],
            'created_at' => (string)$row['created_at']
        ];
    }

    // -------------------------------------------------------------------------
    // 7. SUCCESS RESPONSE
    // -------------------------------------------------------------------------
    // With no matching rows this is an empty array, not a 404 response.
    flashcardListRespond(200, ['flashcard_sets' => $flashcardSets]);

} catch (Throwable $e) {
    // -------------------------------------------------------------------------
    // 8. DATABASE ERROR HANDLING
    // -------------------------------------------------------------------------
    // Log details on the server; return no SQL, tokens, or credentials to users.
    error_log('Flashcard list endpoint failure: ' . $e->getMessage());
    flashcardListRespond(500, ['message' => 'Unable to retrieve flashcard sets.']);
}

