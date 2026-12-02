<?php
/**
 * DELETE /api/delete_flashcard_set.php?set_id=<positive integer>
 * Permanently deletes a flashcard set and all of its cards in one transaction.
 *
 * Auth: existing auth_token cookie, verified against the user table.
 * Only the set's author may delete it.
 *
 * Response: {"message":"Flashcard set deleted successfully.","set_id":1}
 *
 * Requires the updated flash_card_set (set_id, author_id, title, description,
 * created_at) and flash_card (card_id, set_id, created_at, question, answer).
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

// -----------------------------------------------------------------------------
// RESPONSE HELPER
// -----------------------------------------------------------------------------
/** PDO handle, if one is open; rolled back before any early exit. */
$GLOBALS['flashcardDeletePdo'] = null;

function flashcardDeleteRespond(int $status, array $body): void
{
    $pdo = $GLOBALS['flashcardDeletePdo'] ?? null;
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    header('Allow: DELETE');
    flashcardDeleteRespond(405, [
        'message' => 'Method not allowed. Only DELETE requests are accepted.'
    ]);
}

// -----------------------------------------------------------------------------
// 3. CROSS-SITE PROTECTION
// -----------------------------------------------------------------------------
// Reject browser requests explicitly identified as cross-site.
$fetchSite = strtolower($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '');
if ($fetchSite === 'cross-site') {
    flashcardDeleteRespond(403, ['message' => 'Cross-site requests are not allowed.']);
}

// Same-origin validation when an Origin header is present. API clients such
// as Postman normally send no Origin header and continue to work.
if (isset($_SERVER['HTTP_ORIGIN'])) {
    $origin = parse_url($_SERVER['HTTP_ORIGIN']);
    $requestHost = strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]);
    $originHost = is_array($origin) ? strtolower($origin['host'] ?? '') : '';
    $originScheme = is_array($origin) ? strtolower($origin['scheme'] ?? '') : '';
    $requestScheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    if ($originHost === '' || $originHost !== $requestHost || $originScheme !== $requestScheme) {
        flashcardDeleteRespond(403, ['message' => 'Cross-site requests are not allowed.']);
    }
}

// -----------------------------------------------------------------------------
// 4. AUTHENTICATION COOKIE CHECK
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;
if (!is_string($authToken) || trim($authToken) === '' || strlen($authToken) > 64) {
    flashcardDeleteRespond(401, ['message' => 'User not authenticated.']);
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONFIGURATION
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
    error_log('Flashcard delete endpoint: database configuration is missing.');
    flashcardDeleteRespond(500, ['message' => 'Server configuration error.']);
}

try {
    // -------------------------------------------------------------------------
    // 6. DATABASE CONNECTION & AUTHENTICATION VERIFICATION
    // -------------------------------------------------------------------------
    $pdo = new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
    $GLOBALS['flashcardDeletePdo'] = $pdo;

    $userStmt = $pdo->prepare('SELECT user_id FROM `user` WHERE auth_token = :token LIMIT 1');
    $userStmt->execute([':token' => $authToken]);
    $authenticatedUser = $userStmt->fetch();
    if (!$authenticatedUser) {
        flashcardDeleteRespond(401, ['message' => 'User not authenticated.']);
    }
    $userId = (int)$authenticatedUser['user_id'];

    // -------------------------------------------------------------------------
    // 7. VALIDATE REQUIRED SET ID (SIGNED MYSQL INT, NOT SQL TEXT)
    // -------------------------------------------------------------------------
    $rawSetId = $_GET['set_id'] ?? null;
    if ($rawSetId === null || (is_string($rawSetId) && trim($rawSetId) === '')) {
        flashcardDeleteRespond(400, ['message' => 'Flashcard set ID is required.']);
    }

    // Reject arrays, negative numbers, zero, decimals, SQL fragments and
    // values outside a signed MySQL INT (1 through 2147483647).
    if (!is_string($rawSetId) || preg_match('/\A[1-9][0-9]*\z/', $rawSetId) !== 1) {
        flashcardDeleteRespond(400, ['message' => 'Invalid flashcard set ID.']);
    }

    $setId = filter_var($rawSetId, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 2147483647]
    ]);
    if ($setId === false) {
        flashcardDeleteRespond(400, ['message' => 'Invalid flashcard set ID.']);
    }

    // -------------------------------------------------------------------------
    // 8. LOCK SET, CHECK EXISTENCE & OWNERSHIP
    // -------------------------------------------------------------------------
    // The set row is locked so a concurrent edit or delete cannot interleave.
    $pdo->beginTransaction();

    $setStmt = $pdo->prepare(
        'SELECT set_id, author_id FROM `flash_card_set` WHERE set_id = :set_id LIMIT 1 FOR UPDATE'
    );
    $setStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $setStmt->execute();
    $set = $setStmt->fetch();

    if (!$set) {
        flashcardDeleteRespond(404, ['message' => 'Flashcard set not found.']);
    }
    if ((int)$set['author_id'] !== $userId) {
        flashcardDeleteRespond(403, [
            'message' => 'You do not have permission to delete this flashcard set.'
        ]);
    }

    // -------------------------------------------------------------------------
    // 9. DELETE THE SET
    // -------------------------------------------------------------------------
    // flash_card.set_id is declared ON DELETE CASCADE, so the set's cards are
    // removed by the database along with the set.
    $deleteSetStmt = $pdo->prepare(
        'DELETE FROM `flash_card_set` WHERE set_id = :set_id AND author_id = :user_id'
    );
    $deleteSetStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $deleteSetStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
    $deleteSetStmt->execute();

    if ($deleteSetStmt->rowCount() !== 1) {
        // Should be unreachable while the row is locked; roll back to be safe.
        flashcardDeleteRespond(404, ['message' => 'Flashcard set not found.']);
    }

    $pdo->commit();

    // -------------------------------------------------------------------------
    // 10. SUCCESS RESPONSE
    // -------------------------------------------------------------------------
    flashcardDeleteRespond(200, [
        'message' => 'Flashcard set deleted successfully.',
        'set_id' => $setId,
    ]);
} catch (Throwable $e) {
    // -------------------------------------------------------------------------
    // 11. DATABASE ERROR HANDLING & TRANSACTION ROLLBACK
    // -------------------------------------------------------------------------
    // Never return SQL errors, credentials, or authentication details.
    error_log('Flashcard delete endpoint failure: ' . $e->getMessage());
    flashcardDeleteRespond(500, ['message' => 'Unable to delete flashcard set.']);
}
