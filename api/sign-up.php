<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & SESSION
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
// prevent mime type sniffing
header("X-Content-Type-Options: nosniff");
// prevents embeds of the site that could steal user info
header("X-Frame-Options: DENY");
// protect legacy browser users
header("X-XSS-Protection: 1; mode=block");

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// Ensure request method is POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only POST requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. PARSE INPUT DATA
// -----------------------------------------------------------------------------
$input = $_POST;
if (empty($input)) {
    $rawInput = file_get_contents("php://input");
    $input = json_decode($rawInput, true) ?? [];
}

//// CSRF / XSRF Check (if token passed in header or payload)
//$xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;
//if (isset($_SESSION['csrf_token']) && !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["error" => "Invalid or missing XSRF token."]);
//    exit();
//}

$rawUsername = $input['username'] ?? null;
$rawPassword = $input['password'] ?? null;
$rawEmail = $input['email'] ?? null;
$rawRole = $input['role'] ?? null;

// -----------------------------------------------------------------------------
// 3. INPUT VALIDATIONS
// -----------------------------------------------------------------------------

// Test 2: Username presence and max 20 characters check
if ($rawUsername === null || trim($rawUsername) === '') {
    http_response_code(400);
    echo json_encode(["error" => "Username is required."]);
    exit();
}
$username = trim($rawUsername);
if (mb_strlen($username, 'UTF-8') > 20) {
    http_response_code(400);
    echo json_encode(["error" => "Username must be 20 characters or fewer"]);
    exit();
}

// Test 4: Password presence and length check
if ($rawPassword === null || $rawPassword === '') {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Password Length."]);
    exit();
}
$password = $rawPassword;
// Check character bounds (e.g., minimum 6 characters and maximum 60 characters)
if (mb_strlen($password, 'UTF-8') < 6 || mb_strlen($password, 'UTF-8') > 60) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Password Length."]);
    exit();
}

// Email presence & format check
if ($rawEmail === null || trim($rawEmail) === '') {
    http_response_code(400);
    echo json_encode(["error" => "Email is required."]);
    exit();
}

$email = trim($rawEmail);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid email format."]);
    exit();
}

// Test 6: ENUM role validation
$validRoles = ['Admin', 'Student', 'Professor'];
if ($rawRole === null || !in_array($rawRole, $validRoles, true)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid role"]);
    exit();
}
$role = $rawRole;

// -----------------------------------------------------------------------------
// 4. DATABASE CONNECTIVITY & PREPARED STATEMENTS
// -----------------------------------------------------------------------------
$host = 'localhost';
$dbname = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';
$db_pass = '50635573';
$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database connection failed."]);
    exit();
}

try {
    // Test 5: Check for duplicate username or email
    $checkStmt = $pdo->prepare("SELECT user_id, username, email FROM `user` WHERE username = :username OR email = :email");
    $checkStmt->execute([
        ':username' => $username,
        ':email' => $email
    ]);
    $existingUser = $checkStmt->fetch();

    if ($existingUser) {
        http_response_code(409); // 409 Conflict
        if ($existingUser['username'] === $username) {
            echo json_encode(["error" => "Username already exists"]);
        } else {
            echo json_encode(["error" => "Email already registered"]);
        }
        exit();
    }

    if ($role == 'Admin') {
        http_response_code(400);
        echo json_encode([
            "error" => "Users cannot sign up as admins. To become an admin, please contact a developer.",
        ]);
        exit();
    }

    // Hash password with Bcrypt
    $hashedPassword = password_hash($password, PASSWORD_BCRYPT);

    // Start Transaction
    $pdo->beginTransaction();

    // Test 1: Insert new user record into `user` table
    $insertUserStmt = $pdo->prepare("INSERT INTO `user` (username, password, email, role) VALUES (:username, :password, :email, :role)");
    $insertUserStmt->execute([
        ':username' => $username,
        ':password' => $hashedPassword,
        ':email' => $email,
        ':role' => $role
    ]);

    $userId = (int) $pdo->lastInsertId();

    // Initialize `user_info` table record (Foreign key constraint on user_id)
    $insertInfoStmt = $pdo->prepare("INSERT INTO `user_info` (user_id, first_name) VALUES (:user_id, :first_name)");
    $insertInfoStmt->execute([
        ':user_id' => $userId,
        ':first_name' => $username
    ]);

    // Initialize role table if Student
    if ($role === 'Student') {
        $insertStudentStmt = $pdo->prepare("INSERT INTO `student` (user_id) VALUES (:user_id)");
        $insertStudentStmt->execute([':user_id' => $userId]);
    }

    if ($role === 'Professor') {
        $insertProfessorStmt = $pdo->prepare("INSERT INTO `professor` (user_id) VALUES (:user_id)");
        $insertProfessorStmt->execute([':user_id' => $userId]);
    }

    $pdo->commit();

    // Test 1 Successful Response
    http_response_code(200);
    echo json_encode([
        "success" => true,
        "user_id" => $userId
    ]);

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["error" => "An error occurred while creating your account."]);
    exit();
}
