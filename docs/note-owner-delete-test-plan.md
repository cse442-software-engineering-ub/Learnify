# Task 260: View Note shows Delete button on notes the user doesn't own (frontend)

[Back to the README](../README.md)

View Note shows **Move to Trash** only when the note belongs to the signed-in
user. If the server says the user does not own a note, a message appears and the
user stays signed in instead of being sent to the Log In page.

This needs the backend part (task 238): `get_note.php` returns the note's owner
as `author_id` (or `is_owner`), and `trash_note.php` answers **403** for a note
the user does not own. Until then, View Note hides **Move to Trash** for every
note; notes can still be moved to trash from the Notes page and Home.

Accounts: Alex owns the notes (Email: alex.reply61@example.com) and Jamie is
another user (Email: jamie.reply61@example.com). Both use Password: TestP@ssword12!

## Test 1 - Owner still sees Move to Trash and can use it

1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Notes, click New note, enter the title Owner Delete Test and the body Owner note, and click Save Note
4. Open the note Owner Delete Test
5. Verify that the Move to Trash button is shown
6. Click Move to Trash, wait for the countdown to finish, and click Move to Trash in the dialog
7. Verify that you are taken to Notes, Note moved to trash. appears, and Owner Delete Test is no longer in the list
8. Click Trash and verify that Owner Delete Test is there

## Test 2 - Non-owner does not see Move to Trash

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Notes, click New note, enter the title Shared Note Test and the body Only Alex can delete this, and click Save Note
4. Open the note Shared Note Test and copy the web address from the address bar
5. Log out, then log in with Email: jamie.reply61@example.com Password: TestP@ssword12!
6. Paste the copied address into the address bar and press Enter
7. Verify that the title Shared Note Test and the body Only Alex can delete this are shown
8. Verify that there is no Move to Trash button anywhere on the page
9. Refresh the page and verify that the Move to Trash button is still not shown

## Test 3 - Owner still sees Move to Trash after another user views the note

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Notes and open Shared Note Test from Test 2
4. Verify that the Move to Trash button is shown
5. Click Move to Trash, then click Cancel in the dialog
6. Verify that the dialog closes and the note is still shown

## Test 4 - Note already moved to trash in another tab

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Create a note titled Two Tab Test with the body Two tabs and open it
4. Copy the web address and open it in a second browser tab
5. In the second tab, move the note to trash
6. Go back to the first tab, click Move to Trash, wait for the countdown, and click Move to Trash in the dialog
7. Verify that an error message such as Note not found appears in the dialog
8. Verify that you are still logged in and are not sent to the Log In page

## Test 5 - Session expired while viewing your own note

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Create a note titled Session Test with the body Session check and open it
4. Open the same site in a second tab and click Logout there
5. Go back to the first tab, click Move to Trash, wait for the countdown, and click Move to Trash in the dialog
6. Verify that you are sent to the Log In page
7. Log back in with Email: alex.reply61@example.com Password: TestP@ssword12!
8. Click Notes and verify that Session Test is still in the list and was not moved to trash

## Test 6 - Note that does not exist

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Open https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/view-notes/999999999
4. Verify that Note not found is shown
5. Verify that there is no Move to Trash button and you are still logged in

## Test 7 - A trashed note's link no longer shows the note

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Create a note titled Trashed Link Test, open it, and copy the web address
4. Move the note to trash
5. Log out, then log in with Email: jamie.reply61@example.com Password: TestP@ssword12!
6. Paste the copied address into the address bar and press Enter
7. Verify that Note not found is shown and there is no Move to Trash button
