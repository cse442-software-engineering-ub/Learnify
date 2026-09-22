<?php

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json');

require 'db_config.php';

try {
    $pdo = new PDO(
        "mysql:host=$dbHost;dbname=$dbName;charset=utf8mb4",
        $dbUser,
        $dbPass
    );

    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare(
        'SELECT id, title, content FROM notes WHERE id = ?'
    );

    $stmt->execute([1]);

    $note = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($note) {
        echo json_encode($note);
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'Note not found']);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed']);
}