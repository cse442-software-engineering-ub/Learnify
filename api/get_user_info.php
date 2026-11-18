<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & METHOD CHECK
// -----------------------------------------------------------------------------
// Never let PHP warnings or notices leak into the JSON response body.
ini_set('display_errors', '0');

header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
// Responses can contain the signed-in user's email address.
header("Cache-Control: no-store");

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header("Allow: GET");
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION (Header, Native Cookie, or Raw Cookie Parsing)
// -----------------------------------------------------------------------------
$headers = getallheaders();

// A. Check direct custom auth_token header first
$authToken =$headers['auth_token'] ?? $headers['Auth_Token'] ?? $headers['AUTH_TOKEN'] ?? null;

// B. Check native $_COOKIE superglobal (a cookie like auth_token[]=x arrives as an array)
if (!$authToken && isset($_COOKIE['auth_token']) && is_string($_COOKIE['auth_token'])) {
    $authToken =$_COOKIE['auth_token'];
}

// C. Fallback: Parse raw Cookie string (handles whitespace & case-insensitivity)
if (!$authToken && (isset($headers['Cookie']) || isset($headers['cookie']))) {$rawCookie = $headers['Cookie'] ?? $headers['cookie'];
    if (preg_match('/auth_token=([^;\s]+)/', $rawCookie,$matches)) {
        $authToken =$matches[1];
    }
}

if (!$authToken || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "Unauthorized access. Missing auth_token in headers or cookies."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$host    = 'localhost';
$dbname  = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';
$db_pass = '50635573';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $db_user,$db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);

    // -------------------------------------------------------------------------
    // 4. VERIFY AUTHENTICATED USER
    // -------------------------------------------------------------------------
    $authStmt =$pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $authStmt->execute([':token' =>$authToken]);
    $authenticatedUser =$authStmt->fetch();

    if (!$authenticatedUser) {
        http_response_code(401);
        echo json_encode(["error" => "Unauthorized access. Invalid or expired auth_token."]);
        exit();
    }

    // -------------------------------------------------------------------------
    // 5. DETERMINE TARGET USER ID & VALIDATE BOUNDS
    // -------------------------------------------------------------------------
    $rawUserId = $_GET['user_id'] ?? null;
    if (is_string($rawUserId) && trim($rawUserId) === '') {
        $rawUserId = null; // A blank user_id means the authenticated user
    }

    if ($rawUserId !== null) {
        // Non-string values (e.g. ?user_id[]=1) fail the digit check below
        $rawUserId = is_string($rawUserId) ? trim($rawUserId) : '';

        // Check if string length exceeds max digits or value exceeds 32-bit signed int bounds
        // MySQL INT range: -2,147,483,648 to 2,147,483,647
        if (strlen($rawUserId) > 10 || !ctype_digit($rawUserId) || (float)$rawUserId > 2147483647) {
            http_response_code(404);
            echo json_encode(["error" => "User ID too long."]);
            exit();
        }

        $targetUserId = (int)$rawUserId;
    } else {
        $targetUserId = $authenticatedUser['user_id'];
    }

    // -------------------------------------------------------------------------
    // 6. FETCH TARGET USER's PROFILE METADATA
    // -------------------------------------------------------------------------
    // LEFT JOIN user and user_info so profile metadata is safely loaded
    $infoStmt =$pdo->prepare("
        SELECT
            u.user_id,
            u.role,
            u.username,
            u.email,
            ui.first_name,
            ui.last_name,
            ui.pronouns,
            ui.university
        FROM `user` u
        LEFT JOIN `user_info` ui ON u.user_id = ui.user_id
        WHERE u.user_id = :target_id
    ");
    $infoStmt->execute([':target_id' =>$targetUserId]);
    $userInfo =$infoStmt->fetch();

    if (!$userInfo) {
        http_response_code(404);
        echo json_encode(["error" => "User does not exist."]);
        exit();
    }

    // -------------------------------------------------------------------------
    // 7. FORMAT & RETURN RESPONSE
    // -------------------------------------------------------------------------
    $responseInfo = [
        "user_id"    => (int)$userInfo['user_id'],
        "role"       => (string)$userInfo['role'],
        "first_name" => (string)($userInfo['first_name'] ?? ''),
        "last_name"  => (string)($userInfo['last_name'] ?? ''),
        "pronouns"   => (string)($userInfo['pronouns'] ?? ''),
        "university" => (string)($userInfo['university'] ?? ''),
        "username"   => (string)$userInfo['username']
    ];

    // Email is private: only include it when users look up their own account.
    if ((int)$userInfo['user_id'] === (int)$authenticatedUser['user_id']) {
        $responseInfo["email"] = (string)$userInfo['email'];
    }

    http_response_code(200);
    echo json_encode(["user_info" => $responseInfo], JSON_INVALID_UTF8_SUBSTITUTE);
    exit();

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database query failed."]);
    exit();
}
