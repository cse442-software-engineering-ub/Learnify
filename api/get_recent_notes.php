<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION (Direct Header, Cookie, or $_COOKIE Fallback)
// -----------------------------------------------------------------------------
$headers = getallheaders();

// A. Check for custom auth_token header first
$authToken = $headers['auth_token'] ?? $headers['Auth_Token'] ?? $headers['AUTH_TOKEN'] ?? null;

// B. If not in custom header, check native $_COOKIE array
if (!$authToken && isset($_COOKIE['auth_token'])) {
    $authToken = $_COOKIE['auth_token'];
}

// C. Fallback: Parse raw Cookie header if $_COOKIE is empty or disabled
if (!$authToken && (isset($headers['Cookie']) || isset($headers['cookie']))) {
    $rawCookie = $headers['Cookie'] ?? $headers['cookie'];
    if (preg_match('/auth_token=([^;\s]+)/', $rawCookie, $matches)) {
        $authToken = $matches[1];
    }
}

if (!$authToken || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "Unauthorized access. Missing auth_token in headers."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. DATABASE CONNECTION & RETRIEVAL
// -----------------------------------------------------------------------------
$host    = 'localhost';$dbname  = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';$db_pass = '50635573';

//$host    = '127.0.0.1'; // or 'localhost'
//$dbname  = 'cse442_2026_fall_team_t_db'; // Ensure this database exists in phpMyAdmin
//$db_user = 'root';      // Default XAMPP MySQL user
//$db_pass = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $db_user,$db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);

    // Step A: Resolve user_id from user table using auth_token
    $userStmt =$pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' =>$authToken]);
    $user =$userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "Unauthorized access. Invalid or expired auth_token."]);
        exit();
    }

    $authorId = (int)$user['user_id'];

    // Step B: Query up to 6 most recent published notes from `note` table
    $notesStmt = $pdo->prepare("
        SELECT 
            note_id, 
            title, 
            body 
        FROM `note` 
        WHERE author_id = :author_id AND in_trash = 0 
        ORDER BY note_id DESC 
        LIMIT 6
    ");
    $notesStmt->execute([':author_id' => $authorId]);$rawNotes = $notesStmt->fetchAll() ?: [];

    // Step C: Format output items (Extract first line / 100 characters max, strip newlines)
    $formattedNotes = [];
    foreach ($rawNotes as$row) {
        $rawBody =$row['body'] ?? '';

        // Extract first line before any newline character (\r or \n)
        $firstLine = preg_split('/\r\n|\r|\n/', $rawBody)[0] ?? '';
        // Clean trailing/leading whitespace and newlines
        $cleanBody = trim($firstLine);

        // Cap length to first 100 characters without adding trailing dots
        if (mb_strlen($cleanBody, 'UTF-8') > 100) {
            $cleanBody = mb_substr($cleanBody, 0, 100, 'UTF-8');
        }

        $formattedNotes[] = [
            "note_id" => (int)$row['note_id'],
            "title"   => $row['title'] ?? '',
            "body"    => $cleanBody
        ];
    }

    // Step D: Return JSON under "note" key (singular)
    http_response_code(200);
    echo json_encode(["note" => $formattedNotes]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database query failed."]);
    exit();
}
