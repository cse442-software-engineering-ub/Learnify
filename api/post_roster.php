<?php
// Credit to Darren for Sections 1 & 2 -- Robin
// NOTE: No test for email being invalid. This is implied by test 3. If the email is invalid and 
// they were registered properly, an account shouldn't exist for their email.

// Credit to the developers of PHPMailer for the PHP Mailer code. Their repository is located at: https://github.com/PHPMailer/PHPMailer
// PHPMailer is licensed under GNU Lesser General Public License v2.1

//Import PHPMailer classes into the global namespace
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
require '../vendor/autoload.php';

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
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;
//echo $query_string['email'];

// Extract parameters
//Input = {course_id, first_name, last_name, email}

$rawCourseID = $input['course_id'] ?? null;
$rawFirstName = $input['first_name'] ?? null;
$rawLastName = $input['last_name'] ?? null;
$rawEmail = $input['email'] ?? null;

// $xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;

// -----------------------------------------------------------------------------
// 4. XSRF / CSRF PROTECTION CHECK
// -----------------------------------------------------------------------------
// Verify XSRF token against session token (if session exists/initialized)
//if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["message" => htmlspecialchars("Invalid or missing XSRF token.", ENT_QUOTES, 'UTF-8')]);
//    exit();
//}

// -----------------------------------------------------------------------------
// 5. JSON PARAMETER CHECKS
// -----------------------------------------------------------------------------

// Test 7: Check for missing or empty email
if ($rawEmail == null) {
    http_response_code(400);
    echo json_encode(["error" => "Email not provided"]);
    exit();
}

elseif ($rawEmail == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Email is null"]);
    exit();
}

elseif (trim($rawEmail) === '') {
    http_response_code(400);
    echo json_encode(['error' => "Email is empty"]);
    exit();
}


// Test 7: Check for missing or empty first name
if ($rawFirstName == null) {
    http_response_code(400);
    echo json_encode(["error" => "First name not provided"]);
    exit();
}

elseif ($rawFirstName == "null") {
    http_response_code(400);
    echo json_encode(["error" => "First name is null"]);
    exit();
}

elseif (trim($rawFirstName) === '') {
    http_response_code(400);
    echo json_encode(['error' => "First name is empty"]);
    exit();
}


// Test 7: Check for missing or empty last name
if ($rawLastName == null) {
    http_response_code(400);
    echo json_encode(["error" => "Last name not provided"]);
    exit();
}

elseif (trim($rawLastName) === '') {
    http_response_code(400);
    echo json_encode(['error' => "Last name is empty"]);
    exit();
}

// Test 7: Check for missing or empty Course ID
if ($rawCourseID == null) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID not provided"]);
    exit();
}

elseif ($rawCourseID == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Course ID is null"]);
    exit();
}

elseif (trim($rawCourseID) === '') {
    http_response_code(400);
    echo json_encode(['error' => "Course ID is empty"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------
// Test 8: Course ID Too Long
if ((strlen($rawCourseID) > 10 && $rawCourseID[0] != "-") || strlen($rawCourseID) > 11) {
    http_response_code(400);
    echo json_encode(['error' => 'Course ID too long']);
    exit();
}

// Test 9: First name too long
if (mb_strlen($rawFirstName, 'UTF-8') > 50) {
    http_response_code(400);
    echo json_encode(['error' => 'First name too long']);
    exit();
}

// Test 10: Last name too long
if (mb_strlen($rawLastName, 'UTF-8') > 50) {
    http_response_code(400);
    echo json_encode(['error' => 'Last name too long']);
    exit();
}

// Test 11: Email too long
if (strlen($rawEmail) > 254) {
    http_response_code(400);
    echo json_encode(['error' => 'Email too long']);
    exit();
}


// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host    =$dbHost ?? 'localhost';
$dbname  =$dbName ?? 'cse442_2026_fall_team_t_db';
$db_user =$dbUser ?? 'jianhuid';
$db_pass =$dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user,$db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
    $pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true); // Need to stringify integer results to receive them as values
} catch (PDOException $e) {
    echo $e;
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & AUTHORIZATION
// -----------------------------------------------------------------------------

// Test 7: No auth token
$auth_token = $_COOKIE["auth_token"];
//echo "Auth token: " . $_COOKIE["auth_token"];
$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

$found = $stmt->execute([':auth_token' =>$auth_token]);
$user = $stmt->fetch();

if ($user == null) { // User not authenticated
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// Test 6: Unauthorized Course Registration from Student
if ($user['role'] == "Student") {
    http_response_code(403);
    echo json_encode(["error" => "User not authorized"]);
    exit();
}

// Test 13: Unauthorized Course Registration (Professor)
if ($user['role'] == "Professor") {
    http_response_code(403);
    $get_professor_id_stmt = $pdo->prepare("SELECT professor_id FROM course WHERE course_id = :course_id;");
    $found = $get_professor_id_stmt->execute([":course_id" => $rawCourseID]);
    $professor_id_result = $get_professor_id_stmt->fetch();
    $professor_id = $professor_id_result["professor_id"];

    if ($professor_id != $user["user_id"]) {
        echo json_encode(["error" => "User not authorized"]);
        exit();
    }
}

// -----------------------------------------------------------------------------
// 7. ADD STUDENT REGISTRATION TO DATABASE
// -----------------------------------------------------------------------------

// Get the user info of the user with the provided email
$get_user_info_stmt = $pdo->prepare("SELECT user_info.user_id, user_info.first_name, user_info.last_name, `user`.email FROM user_info JOIN `user` ON user_info.user_id WHERE `user`.user_id = user_info.user_id AND `user`.email = :email;");
$found = $get_user_info_stmt->execute([":email" => $rawEmail]);
$user_info = $get_user_info_stmt->fetch();

// See if the user is already registered for this course
$get_course_enrollment_stmt = $pdo->prepare("SELECT * FROM course_enrollment WHERE user_id = :user_id AND course_id = :course_id");
$found = $get_course_enrollment_stmt->execute([":user_id" => $user_info['user_id'], ":course_id" => $rawCourseID]);
$course_enrollment = $get_course_enrollment_stmt->fetch();

// Test 3 - Attempt to Add Course Registration of New User (Professor)
$success = False;

$does_user_exist_stmt = $pdo->prepare("SELECT * FROM `user` WHERE `user`.email = :email;");
$user_exist_check = $does_user_exist_stmt->execute([":email" => $rawEmail]);
$does_user_exist = $does_user_exist_stmt->fetch();

if (!$does_user_exist) {
    http_response_code(400);
    echo json_encode(["error" => "User not registered on Learnify"]);
    exit();
}

if ($user_info == null) {
    http_response_code(400);
    echo json_encode(["error" => "This student doesn't have a name. Please ask the student to add a name in the Settings page or to contact a developer"]);
    exit();
}

// Test 4 - Add Course Registration of Existing User With Wrong Name (Professor)
elseif ($user_info['first_name'] != $rawFirstName || $user_info['last_name'] != $rawLastName) {
    http_response_code(400);
    echo json_encode([["error" => "Name and email do not match records"], 
    ["request_first" => $rawFirstName],
    ["request_last" => $rawLastName],
    ["record_first" => $user_info['first_name']],
    ["record_last" => $user_info['last_name']]
    ]);
}

// Test 5 - User Already Registered (Professor)
elseif ($course_enrollment != null) { // User already registered
    http_response_code(400);
    echo json_encode(["error" => "User already registered for course"]);
}

// Tests 1 & 2 - Successfully Add Course Registration of Non-New User
else { // Everything looks good. Add to database
    $invite_code = rand(0, 2147483647);

    $add_registration_stmt = $pdo->prepare("INSERT INTO course_enrollment VALUES (:course_id, :user_id, False, :invite_code);");
    /*echo "Course ID: " . $rawCourseID . "\n";
    echo "User ID: " . $user["user_id"] . "\n";
    echo "Invite code: " . $invite_code . "\n";*/
    
    $added = $add_registration_stmt->execute([
        ":course_id" => $rawCourseID,
        ":user_id" => $user_info['user_id'],
        ":invite_code" => $invite_code
    ]);

    $get_course_enrollment_stmt = $pdo->prepare("SELECT * FROM course_enrollment WHERE user_id = :user_id AND course_id = :course_id");
    $found = $get_course_enrollment_stmt->execute([":user_id" => $user_info['user_id'], ":course_id" => $rawCourseID]);
    $course_enrollment = $get_course_enrollment_stmt->fetch();
    http_response_code(200);
    echo json_encode([
        "message" => "User added to course roster",
        "course_id" => intval($course_enrollment["course_id"]),
        "user_id" => intval($course_enrollment["user_id"]),
        "is_enrolled" => "False",
        "invite_code" => intval($course_enrollment["invite_code"]),
    ]);
    $success = True;
}


// -----------------------------------------------------------------------------
// 8. SEND EMAIL TO STUDENT
// -----------------------------------------------------------------------------

// NOTE: EUGH I hate SMTP

// Tests 1 & 2 - Successfully Add Course Registration of Non-New User

if ($success) {
    //Create a new PHPMailer instance
    $mail = new PHPMailer();

    //Tell PHPMailer to use SMTP
    $mail->isSMTP();

    //Enable SMTP debugging
    $mail->SMTPDebug = SMTP::DEBUG_SERVER;
    $mail->SMTPDebug = 0;
    $mail->isHTML(true);

    //Set the hostname of the mail server
    $mail->Host = 'smtp.gmail.com';
    //Use `$mail->Host = gethostbyname('smtp.gmail.com');`
    //if your network does not support SMTP over IPv6,
    //though this may cause issues with TLS

    //Set the SMTP port number:
    // - 465 for SMTP with implicit TLS, a.k.a. RFC8314 SMTPS or
    // - 587 for SMTP+STARTTLS
    $mail->Port = 465;

    //Set the encryption mechanism to use:
    // - SMTPS (implicit TLS on port 465) or
    // - STARTTLS (explicit TLS on port 587)
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;

    //Whether to use SMTP authentication
    $mail->SMTPAuth = true;

    //Username to use for SMTP authentication - use full email address for gmail
    $mail->Username = 'sitelearnify@gmail.com'; 

    //Password to use for SMTP authentication
    //For Gmail accounts with 2-Step Verification enabled, use an app password:
    //https://support.google.com/accounts/answer/185833
    $mail->Password = 'psqa nuzm dpbv ikla'; // Need to add to env variables

    //Set who the message is to be sent from
    //Note that with gmail you can only use your account address (same as `Username`)
    //or predefined aliases that you have configured within your account.
    //Do not use user-submitted addresses in here
    $mail->setFrom('sitelearnify@gmail.com', 'Learnify');

    //Set who the message is to be sent to
    if ($rawLastName) {
        $mail->addAddress($rawEmail, $rawFirstName . " " . $rawLastName);
    }
    else {
        $mail->addAddress($rawEmail, $rawFirstName);
    }

    $get_course_info_stmt = $pdo->prepare("SELECT code FROM course WHERE course_id = :course_id");
    $found = $get_course_info_stmt->execute([":course_id" => $rawCourseID]);
    $course_id = $get_course_info_stmt->fetch();

    $get_professor_name_stmt = $pdo->prepare("SELECT first_name, last_name FROM user_info WHERE user_id = :professor_id");
    $found = $get_professor_name_stmt->execute([":professor_id" => $professor_id]);
    $professor = $get_professor_name_stmt->fetch();


    //Set the subject line
    if ($professor['last_name'] != null) {
        $mail->Subject = $professor['first_name'] . " " . $professor['last_name'] . ' has invited you to ' . $course_id['code'] . ' on Learnify!';
    }
    else {
        $mail->Subject = $professor['first_name'] . ' has invited you to ' . $course_id['code'] . ' on Learnify!';
    }

    //Replace the plain text body with one created manually
    $mail->Body = 'Hi ' . $user_info['first_name'] . ',<br><br>Your professor has invited you to their discussion page on Learnify! You can <a href="https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/join-course">join</a> using the invite code below.<br><br><div style="text-align: center;">
<b>Invite code: </b>' . $invite_code . '</div>';

    //send the message, check for errors
    if (!$mail->send()) {
        echo 'Mailer Error: ' . $mail->ErrorInfo;
    } else {
        //echo 'Message sent!';
        //Section 2: IMAP
        //Uncomment these to save your message in the 'Sent Mail' folder.
        #save_mail($mail->getSentMIMEMessage());
    }
}
