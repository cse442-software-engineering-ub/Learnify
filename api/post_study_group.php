<?php
// Credit to Darren for Sections 1 & 2 -- Robin

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");

// Prevent MIME-sniffing
header("X-Content-Type-Options: nosniff");

// Additional recommended security headers for API endpoints
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

// Start session securely for XSRF token handling
if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only POST requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA (Using JSON_BIGINT_AS_STRING to prevent 64-bit int float casting)
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true, 512, JSON_BIGINT_AS_STRING);

if (!is_array($input)) {
    $input = $_POST;
}

$rawGroupName   = $input['name'] ?? null;
$rawMaxMembers  = $input['max_members'] ?? null;
$rawDescription = $input['description'] ?? '';

// -----------------------------------------------------------------------------
// 4. JSON PARAMETER CHECKS
// -----------------------------------------------------------------------------

// Missing params
if ($rawGroupName === null || $rawGroupName === '') {
    http_response_code(400);
    echo json_encode(["error" => "Group name not provided"]);
    exit();
}

if ($rawMaxMembers === null || $rawMaxMembers === '') {
    http_response_code(400);
    echo json_encode(["error" => "Max members not provided"]);
    exit();
}

if (!is_string($rawDescription)) {
    http_response_code(400);
    echo json_encode(["error" => "Description is invalid"]);
    exit();
}

// Invalid params
if (!is_string($rawGroupName) || trim($rawGroupName) === '' || $rawGroupName === "null") {
    http_response_code(400);
    echo json_encode(["error" => "Group name is required"]);
    exit();
}

if ($rawMaxMembers === "null") {
    http_response_code(400);
    echo json_encode(["error" => "Max members is required"]);
    exit();
}

// Ensure max_members is handled as a string for validation
$rawMaxMembersStr = trim((string)$rawMaxMembers);

if (!preg_match('/^\d+$/', $rawMaxMembersStr)) {
    http_response_code(400);
    echo json_encode(["error" => "Max members is invalid"]);
    exit();
}

$rawGroupName   = trim($rawGroupName);
$rawDescription = trim($rawDescription);

// -----------------------------------------------------------------------------
// 5. LENGTH & VALUE CONSTRAINTS
// -----------------------------------------------------------------------------

// Group name too long
if (mb_strlen($rawGroupName, 'UTF-8') > 100) {
    http_response_code(400);
    echo json_encode(['error' => 'Group name too long']);
    exit();
}

// Description too long
if (mb_strlen($rawDescription, 'UTF-8') > 150) {
    http_response_code(400);
    echo json_encode(['error' => 'Description too long']);
    exit();
}

// Largest group size allowed ("MAX" in the frontend)
const MAX_GROUP_MEMBERS = 999;

// Strip leading zeros and check the length first, so huge digit strings
// fall through to the max-bound error without overflowing the int cast.
$rawMaxMembersStr = ltrim($rawMaxMembersStr, '0') ?: '0';
$maxMembers = strlen($rawMaxMembersStr) <= 3 ? (int)$rawMaxMembersStr : PHP_INT_MAX;

// Enforce minimum bound (at least 2 members)
if ($maxMembers < 2) {
    http_response_code(400);
    echo json_encode(["error" => "Group size must be at least 2."]);
    exit();
}

// Enforce maximum bound
if ($maxMembers > MAX_GROUP_MEMBERS) {
    http_response_code(400);
    echo json_encode(["error" => "Group size must be at most " . MAX_GROUP_MEMBERS . "."]);
    exit();
}

$auth_token = $_COOKIE["auth_token"] ?? null;
if (!is_string($auth_token) || trim($auth_token) === '' || strlen($auth_token) > 64) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host    = $dbHost ?? 'localhost';
$dbname  = $dbName ?? 'cse442_2026_fall_team_t_db';
$db_user = $dbUser ?? 'jianhuid';
$db_pass = $dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
    $pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & CREATE STUDY GROUP
// -----------------------------------------------------------------------------
try {
    $stmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :auth_token");
    $stmt->execute([':auth_token' => $auth_token]);
    $user = $stmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("INSERT INTO `study_group` (`name`, `description`, `max_members`) VALUES (:group_name, :descript, :max_members)");
    $stmt->execute([
        ':group_name'  => $rawGroupName,
        ':descript'    => $rawDescription,
        ':max_members' => $maxMembers
    ]);

    $newGroupID = (int)$pdo->lastInsertId();

    // The creator is added as a member and admin. Invite codes stay NULL until generated.
    $stmt = $pdo->prepare("INSERT INTO `study_group_membership` (`group_id`, `user_id`, `is_member`, `is_admin`, `invite_code`) VALUES (:group_id, :user_id, 1, 1, NULL)");
    $stmt->execute([
        ':group_id' => $newGroupID,
        ':user_id'  => $user['user_id']
    ]);

    $pdo->commit();

    http_response_code(200);
    echo json_encode([
        "message"  => "Study group created",
        "group_id" => $newGroupID,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Study group creation failed: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Study group creation failed. Please try again."]);
    exit();
}
?>
