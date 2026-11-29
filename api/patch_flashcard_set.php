<?php
/**
 * PATCH /api/patch_flashcard_set.php
 * Lets the owner of a flashcard set edit its title/description, update
 * existing cards, add new cards and delete cards in one atomic transaction.
 *
 * Request: {"set_id": 1,
 *           "title": "...",
 *           "description": "..." | null   (optional; omitted = unchanged,
 *                                          null/blank = cleared),
 *           "updated_cards": [{"card_id": 1, "question": "...", "answer": "..."}],
 *           "new_cards": [{"question": "...", "answer": "..."}],
 *           "deleted_card_ids": [2, 3]}
 * Auth: existing auth_token cookie, verified against the user table.
 * Only the set's author may edit it.
 *
 * Response: {"message":"Changes saved successfully.","set_id":1,
 *            "cards_updated":1,"cards_added":1,"cards_deleted":1}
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
// RESPONSE & VALIDATION HELPER FUNCTIONS
// -----------------------------------------------------------------------------
const FLASHCARD_MAX_TITLE = 100;
const FLASHCARD_MAX_DESCRIPTION = 300;
const FLASHCARD_MAX_CARD_FIELD = 150;
const FLASHCARD_MAX_CARDS = 1000;
const MYSQL_SIGNED_INT_MAX = 2147483647;

/** PDO handle, if one is open; rolled back before any early exit. */
$GLOBALS['flashcardPatchPdo'] = null;

function flashcardPatchRespond(int $status, array $body): void
{
    $pdo = $GLOBALS['flashcardPatchPdo'] ?? null;
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function flashcardPatchValidationFailed(array $errors): void
{
    flashcardPatchRespond(400, [
        'message' => 'Fix the highlighted fields before saving changes.',
        'errors' => $errors,
    ]);
}

function flashcardPatchFieldLength(string $value): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value, 'UTF-8');
    }

    // Unicode code-point count when mbstring is not installed.
    $count = preg_match_all('/[\s\S]/u', $value);
    return $count === false ? strlen($value) : $count;
}

/**
 * A valid ID is a JSON integer (not a string, float, bool or array) inside
 * the signed MySQL INT range 1..2147483647.
 */
function flashcardPatchIsValidId($value): bool
{
    return is_int($value) && $value >= 1 && $value <= MYSQL_SIGNED_INT_MAX;
}

/**
 * Validates a card's question and answer, writing errors under $prefix.
 * Returns the trimmed values.
 */
function flashcardPatchValidateCardText(stdClass $card, string $prefix, array &$errors): array
{
    $questionRaw = $card->question ?? null;
    $answerRaw = $card->answer ?? null;
    $question = is_string($questionRaw) ? trim($questionRaw) : '';
    $answer = is_string($answerRaw) ? trim($answerRaw) : '';

    if ($question === '') {
        $errors["$prefix.question"] = 'Enter a question.';
    } elseif (flashcardPatchFieldLength($question) > FLASHCARD_MAX_CARD_FIELD) {
        $errors["$prefix.question"] = 'Question cannot exceed 150 characters.';
    }

    if ($answer === '') {
        $errors["$prefix.answer"] = 'Enter an answer.';
    } elseif (flashcardPatchFieldLength($answer) > FLASHCARD_MAX_CARD_FIELD) {
        $errors["$prefix.answer"] = 'Answer cannot exceed 150 characters.';
    }

    return ['question' => $question, 'answer' => $answer];
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'PATCH') {
    header('Allow: PATCH');
    flashcardPatchRespond(405, [
        'message' => 'Method not allowed. Only PATCH requests are accepted.'
    ]);
}

// -----------------------------------------------------------------------------
// 3. REQUEST CONTENT TYPE & CROSS-SITE PROTECTION
// -----------------------------------------------------------------------------
// JSON-only: blocks simple cross-site form submissions.
$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if ($contentType !== 'application/json') {
    flashcardPatchRespond(415, ['message' => 'Content-Type must be application/json.']);
}

// Reject browser requests explicitly identified as cross-site.
$fetchSite = strtolower($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '');
if ($fetchSite === 'cross-site') {
    flashcardPatchRespond(403, ['message' => 'Cross-site requests are not allowed.']);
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
        flashcardPatchRespond(403, ['message' => 'Cross-site requests are not allowed.']);
    }
}

// -----------------------------------------------------------------------------
// 4. AUTHENTICATION COOKIE CHECK
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;
if (!is_string($authToken) || trim($authToken) === '' || strlen($authToken) > 64) {
    flashcardPatchRespond(401, ['message' => 'User not authenticated.']);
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
    error_log('Flashcard patch endpoint: database configuration is missing.');
    flashcardPatchRespond(500, ['message' => 'Server configuration error.']);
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
    $GLOBALS['flashcardPatchPdo'] = $pdo;

    $userStmt = $pdo->prepare('SELECT user_id FROM `user` WHERE auth_token = :token LIMIT 1');
    $userStmt->execute([':token' => $authToken]);
    $authenticatedUser = $userStmt->fetch();
    if (!$authenticatedUser) {
        flashcardPatchRespond(401, ['message' => 'User not authenticated.']);
    }
    $userId = (int)$authenticatedUser['user_id'];

    // -------------------------------------------------------------------------
    // 7. READ & PARSE JSON REQUEST BODY
    // -------------------------------------------------------------------------
    $rawBody = file_get_contents('php://input');
    if ($rawBody === false || strlen($rawBody) > 4 * 1024 * 1024) {
        flashcardPatchRespond(413, ['message' => 'Request body is too large.']);
    }

    // Decode as objects so JSON objects ({}) and arrays ([]) stay distinct.
    try {
        $input = json_decode($rawBody, false, 32, JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        flashcardPatchRespond(400, ['message' => 'Invalid JSON request body.']);
    }
    if (!($input instanceof stdClass)) {
        flashcardPatchRespond(400, ['message' => 'Invalid JSON request body.']);
    }

    // -------------------------------------------------------------------------
    // 8. VALIDATE SET ID (JSON INTEGER WITHIN SIGNED MYSQL INT)
    // -------------------------------------------------------------------------
    $rawSetId = $input->set_id ?? null;
    if ($rawSetId === null) {
        flashcardPatchRespond(400, ['message' => 'Flashcard set ID is required.']);
    }
    if (!flashcardPatchIsValidId($rawSetId)) {
        flashcardPatchRespond(400, ['message' => 'Invalid flashcard set ID.']);
    }
    $setId = $rawSetId;

    // -------------------------------------------------------------------------
    // 9. LOCK SET, CHECK EXISTENCE & OWNERSHIP
    // -------------------------------------------------------------------------
    // Everything from here runs inside one transaction; the set row is locked
    // so concurrent edits cannot interleave (e.g. both deleting the last card).
    $pdo->beginTransaction();

    $setStmt = $pdo->prepare(
        'SELECT set_id, author_id FROM `flash_card_set` WHERE set_id = :set_id LIMIT 1 FOR UPDATE'
    );
    $setStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $setStmt->execute();
    $set = $setStmt->fetch();

    if (!$set) {
        flashcardPatchRespond(404, ['message' => 'Flashcard set not found.']);
    }
    if ((int)$set['author_id'] !== $userId) {
        flashcardPatchRespond(403, [
            'message' => 'You do not have permission to edit this flashcard set.'
        ]);
    }

    $cardIdStmt = $pdo->prepare(
        'SELECT card_id FROM `flash_card` WHERE set_id = :set_id FOR UPDATE'
    );
    $cardIdStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $cardIdStmt->execute();
    $existingCardIds = [];
    foreach ($cardIdStmt->fetchAll() as $row) {
        $existingCardIds[(int)$row['card_id']] = true;
    }

    // -------------------------------------------------------------------------
    // 10. INPUT VALIDATION (METADATA)
    // -------------------------------------------------------------------------
    $errors = [];

    $titleRaw = $input->title ?? null;
    $title = is_string($titleRaw) ? trim($titleRaw) : '';
    if ($title === '') {
        $errors['title'] = 'Title is required.';
    } elseif (flashcardPatchFieldLength($title) > FLASHCARD_MAX_TITLE) {
        $errors['title'] = 'Title cannot exceed 100 characters.';
    }

    // Omitted description = keep existing; null or blank = clear it.
    $updateDescription = property_exists($input, 'description');
    $description = null;
    if ($updateDescription && $input->description !== null) {
        if (!is_string($input->description)) {
            $errors['description'] = 'Description must be a string.';
        } else {
            $description = trim($input->description);
            if ($description === '') {
                $description = null;
            } elseif (flashcardPatchFieldLength($description) > FLASHCARD_MAX_DESCRIPTION) {
                $errors['description'] = 'Description cannot exceed 300 characters.';
            }
        }
    }

    // -------------------------------------------------------------------------
    // 11. INPUT VALIDATION (UPDATED CARDS)
    // -------------------------------------------------------------------------
    $updatedCardsRaw = $input->updated_cards ?? null;
    $updatedCards = [];
    $updatedIds = [];
    if (!is_array($updatedCardsRaw)) {
        $errors['updated_cards'] = 'Updated cards must be an array.';
    } elseif (count($updatedCardsRaw) > FLASHCARD_MAX_CARDS) {
        $errors['updated_cards'] = 'A set cannot contain more than ' . FLASHCARD_MAX_CARDS . ' cards.';
    } else {
        foreach ($updatedCardsRaw as $index => $card) {
            $prefix = "updated_cards.$index";
            if (!($card instanceof stdClass)) {
                $errors["$prefix.card_id"] = 'Invalid flashcard ID.';
                $errors["$prefix.question"] = 'Enter a question.';
                $errors["$prefix.answer"] = 'Enter an answer.';
                continue;
            }

            $cardId = $card->card_id ?? null;
            if (!flashcardPatchIsValidId($cardId)) {
                $errors["$prefix.card_id"] = 'Invalid flashcard ID.';
                $cardId = null;
            } elseif (isset($updatedIds[$cardId])) {
                $errors["$prefix.card_id"] = 'Duplicate flashcard ID.';
            } elseif (!isset($existingCardIds[$cardId])) {
                $errors["$prefix.card_id"] = 'Flashcard does not belong to this set.';
            }
            if ($cardId !== null) {
                $updatedIds[$cardId] = true;
            }

            $text = flashcardPatchValidateCardText($card, $prefix, $errors);
            $updatedCards[] = ['card_id' => $cardId] + $text;
        }
    }

    // -------------------------------------------------------------------------
    // 12. INPUT VALIDATION (NEW CARDS)
    // -------------------------------------------------------------------------
    $newCardsRaw = $input->new_cards ?? null;
    $newCards = [];
    if (!is_array($newCardsRaw)) {
        $errors['new_cards'] = 'New cards must be an array.';
    } elseif (count($newCardsRaw) > FLASHCARD_MAX_CARDS) {
        $errors['new_cards'] = 'A set cannot contain more than ' . FLASHCARD_MAX_CARDS . ' cards.';
    } else {
        foreach ($newCardsRaw as $index => $card) {
            $prefix = "new_cards.$index";
            if (!($card instanceof stdClass)) {
                $errors["$prefix.question"] = 'Enter a question.';
                $errors["$prefix.answer"] = 'Enter an answer.';
                continue;
            }
            $newCards[] = flashcardPatchValidateCardText($card, $prefix, $errors);
        }
    }

    // -------------------------------------------------------------------------
    // 13. INPUT VALIDATION (DELETED CARD IDS)
    // -------------------------------------------------------------------------
    $deletedIdsRaw = $input->deleted_card_ids ?? null;
    $deletedIds = [];
    if (!is_array($deletedIdsRaw)) {
        $errors['deleted_card_ids'] = 'Deleted card IDs must be an array.';
    } elseif (count($deletedIdsRaw) > FLASHCARD_MAX_CARDS) {
        $errors['deleted_card_ids'] = 'A set cannot contain more than ' . FLASHCARD_MAX_CARDS . ' cards.';
    } else {
        foreach ($deletedIdsRaw as $index => $cardId) {
            $key = "deleted_card_ids.$index";
            if (!flashcardPatchIsValidId($cardId)) {
                $errors[$key] = 'Invalid flashcard ID.';
            } elseif (isset($deletedIds[$cardId])) {
                $errors[$key] = 'Duplicate flashcard ID.';
            } elseif (isset($updatedIds[$cardId])) {
                $errors[$key] = 'A flashcard cannot be updated and deleted in the same request.';
            } elseif (!isset($existingCardIds[$cardId])) {
                $errors[$key] = 'Flashcard does not belong to this set.';
            }
            if (is_int($cardId)) {
                $deletedIds[$cardId] = true;
            }
        }
    }

    // -------------------------------------------------------------------------
    // 14. FINAL CARD COUNT CHECK (EVALUATED AFTER ADDS AND DELETES)
    // -------------------------------------------------------------------------
    // Only meaningful once every operation is individually valid, so that a
    // delete-and-replace in one request is judged on the final result.
    if ($errors === []) {
        $finalCount = count($existingCardIds) - count($deletedIds) + count($newCards);
        if ($finalCount < 1) {
            $errors['cards'] = 'A flashcard set must contain at least one card.';
        } elseif ($finalCount > FLASHCARD_MAX_CARDS) {
            $errors['cards'] = 'A set cannot contain more than ' . FLASHCARD_MAX_CARDS . ' cards.';
        }
    }

    if ($errors !== []) {
        flashcardPatchValidationFailed($errors);
    }

    // -------------------------------------------------------------------------
    // 15. APPLY CHANGES (SAME TRANSACTION)
    // -------------------------------------------------------------------------
    if ($updateDescription) {
        $metaStmt = $pdo->prepare(
            'UPDATE `flash_card_set` SET `title` = :title, `description` = :description '
            . 'WHERE set_id = :set_id'
        );
        $metaStmt->bindValue(':description', $description, $description === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
    } else {
        $metaStmt = $pdo->prepare(
            'UPDATE `flash_card_set` SET `title` = :title WHERE set_id = :set_id'
        );
    }
    $metaStmt->bindValue(':title', $title, PDO::PARAM_STR);
    $metaStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
    $metaStmt->execute();

    if ($updatedCards !== []) {
        $updateStmt = $pdo->prepare(
            'UPDATE `flash_card` SET `question` = :question, `answer` = :answer '
            . 'WHERE card_id = :card_id AND set_id = :set_id'
        );
        foreach ($updatedCards as $card) {
            $updateStmt->bindValue(':question', $card['question'], PDO::PARAM_STR);
            $updateStmt->bindValue(':answer', $card['answer'], PDO::PARAM_STR);
            $updateStmt->bindValue(':card_id', $card['card_id'], PDO::PARAM_INT);
            $updateStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
            $updateStmt->execute();
        }
    }

    if ($deletedIds !== []) {
        $deleteStmt = $pdo->prepare(
            'DELETE FROM `flash_card` WHERE card_id = :card_id AND set_id = :set_id'
        );
        foreach (array_keys($deletedIds) as $cardId) {
            $deleteStmt->bindValue(':card_id', $cardId, PDO::PARAM_INT);
            $deleteStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
            $deleteStmt->execute();
        }
    }

    if ($newCards !== []) {
        $insertStmt = $pdo->prepare(
            'INSERT INTO `flash_card` (`set_id`, `created_at`, `question`, `answer`) '
            . 'VALUES (:set_id, :created_at, :question, :answer)'
        );
        $createdAt = date('Y-m-d H:i:s');
        foreach ($newCards as $card) {
            $insertStmt->bindValue(':set_id', $setId, PDO::PARAM_INT);
            $insertStmt->bindValue(':created_at', $createdAt, PDO::PARAM_STR);
            $insertStmt->bindValue(':question', $card['question'], PDO::PARAM_STR);
            $insertStmt->bindValue(':answer', $card['answer'], PDO::PARAM_STR);
            $insertStmt->execute();
        }
    }

    $pdo->commit();

    // -------------------------------------------------------------------------
    // 16. SUCCESS RESPONSE
    // -------------------------------------------------------------------------
    flashcardPatchRespond(200, [
        'message' => 'Changes saved successfully.',
        'set_id' => $setId,
        'cards_updated' => count($updatedCards),
        'cards_added' => count($newCards),
        'cards_deleted' => count($deletedIds),
    ]);
} catch (Throwable $e) {
    // -------------------------------------------------------------------------
    // 17. DATABASE ERROR HANDLING & TRANSACTION ROLLBACK
    // -------------------------------------------------------------------------
    // Never return SQL errors, credentials, or authentication details.
    error_log('Flashcard patch endpoint failure: ' . $e->getMessage());
    flashcardPatchRespond(500, ['message' => 'Unable to save flashcard set changes.']);
}
