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

$serverName = $_SERVER['SERVER_NAME'];

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;

$rawEmail = $input['email'] ?? null;

//// CSRF / XSRF Check (if token passed in header or payload)
//$xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;
//if (isset($_SESSION['csrf_token']) && !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["error" => "Invalid or missing XSRF token."]);
//    exit();
//}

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

if ($rawEmail == null) {
    http_response_code(400);
    echo json_encode(["error" => "Email must be provided"]);
    exit();
}

if ($rawEmail == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Email must be provided"]);
    exit();
}

if (trim($rawEmail) === '') {
    http_response_code(400);
    echo json_encode(['error' => "Email must be provided"]);
    exit();
}

if (!filter_var($rawEmail, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['error' => "Invalid email"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------
/*if (strlen($rawResetToken) > 64) {
    http_response_code(400);
    echo json_encode(['error' => 'Reset token too long']);
    exit();
}

if (strlen($rawPassword) > 60) {
    http_response_code(400);
    echo json_encode(['error' => 'Password too long']);
    exit();
}

elseif (strlen($rawPassword) < 6) {
    http_response_code(400);
    echo json_encode(['error' => 'Password too short']);
    exit();
}*/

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



$get_user_stmt = $pdo->prepare("SELECT * FROM `user` WHERE email= :email;");
$found = $get_user_stmt->execute([":email" => $rawEmail]);
$user = $get_user_stmt->fetch();

if ($user) {
    $password_reset_token = hash('sha256', random_bytes(32));
    $add_password_reset_stmt = $pdo->prepare("REPLACE INTO password_resets (email, reset_token) VALUES (:email, :reset_token);");

    $added = $add_password_reset_stmt->execute([
        ":email" => $rawEmail,
        ":reset_token" => $password_reset_token
    ]);

    // -----------------------------------------------------------------------------
    // 8. SEND PASSWORD RESET EMAIL
    // -----------------------------------------------------------------------------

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
    $mail->Password = 'psqa nuzm dpbv ikla '; // Robin has this. Need to add to env variables

    //Set who the message is to be sent from
    //Note that with gmail you can only use your account address (same as `Username`)
    //or predefined aliases that you have configured within your account.
    //Do not use user-submitted addresses in here
    $mail->setFrom('sitelearnify@gmail.com', 'Learnify');

    //Set who the message is to be sent to

    $get_user_info_stmt = $pdo->prepare("SELECT user_info.user_id, user_info.first_name, user_info.last_name, `user`.email FROM user_info JOIN `user` ON user_info.user_id WHERE `user`.user_id = user_info.user_id AND `user`.email = :email;");
    $found = $get_user_info_stmt->execute([":email" => $rawEmail]);
    $user_info = $get_user_info_stmt->fetch();


    if ($user_info['first_name'] && $user_info['last_name']) {
        $mail->addAddress($rawEmail, $rawFirstName . " " . $rawLastName);
    }
    elseif ($user_info['first_name']) {
        $mail->addAddress($rawEmail, $rawFirstName);
    }
    else {
        $mail->addAddress($rawEmail, 'Learnify user');
    }

    //Set the subject line
    $mail->Subject = "Password Reset Request for Learnify";


    // Set body
    if ($user_info) {

        if ($user_info['first_name'] == null || $user_info['first_name'] == 'null' || $user_info['first_name'] == '') {
            $mail->Body = '<meta charset="UTF-8"> Hi, <br><br>You can reset your Learnify password by clicking the link below. If this was a mistake, ignore this email and nothing will happen.<br><br><div style="text-align: center;"><b>Reset password: </b><a href="https://' . $serverName . '/CSE442/2026-Fall/cse-442t/#/reset-password?reset-token=' . $password_reset_token . '">Click here</a></div>';
        }

        else {
            $mail->Body = '<meta charset="UTF-8"> Hi ' . $user_info['first_name'] . ', <br><br>You can reset your Learnify password by clicking the link below. If this was a mistake, ignore this email and nothing will happen.<br><br><div style="text-align: center;"><b>Reset password: </b><a href="https://' . $serverName . '/CSE442/2026-Fall/cse-442t/#/reset-password?reset-token=' . $password_reset_token . '">Click here</a></div>';
        }

        //send the message, check for errors
    }
    else {
            $mail->Body = '<meta charset="UTF-8"> Hi, <br><br>You can reset your Learnify password by clicking the link below. If this was a mistake, ignore this email and nothing will happen.<br><br><div style="text-align: center;"><b>Reset password: </b><a href="https://' . $serverName . '/CSE442/2026-Fall/cse-442t/#/reset-password?reset-token=' . $password_reset_token . '">Click here</a></div>';
    }

    
    if (!$mail->send()) {
    echo 'Mailer Error: ' . $mail->ErrorInfo;
    } else {
        http_response_code(200);
        echo json_encode(["message" => "Password reset email sent successfully"]);
    }

}

else {
    http_response_code(400);
    echo json_encode(["error" => "Unknown email"]);
    exit();
}