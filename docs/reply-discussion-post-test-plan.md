# User story 61: Reply to a Class Discussion Post

[Back to the README](../README.md)

## Test 1 - Reply to a discussion post as a student

1. Open the Log In page: https://cattle.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion and select CSE 100
4. Open the post titled Student Reply Test
5. Verify that the page shows 0 replies and a box labeled Reply as Alex Student
6. Enter the reply: This explanation helped me understand the topic.
7. Click Reply
8. Verify that Reply posted. appears and the reply box is cleared
9. Verify that 1 reply shows the same text with Reply from Alex Student
10. Refresh the page and verify that the reply is still there
11. Click Back to discussion and verify that the post shows Replies: 1

## Test 2 - Reply to a discussion post as a professor

1. Open the Log In page.
2. Log in with Email: taylor.reply61@example.com Password: TestP@ssword12!
3. Click Discussion and select CSE 100
4. Open the post titled Professor Reply Test
5. Verify that the page shows 0 replies and a box labeled Reply as Taylor Professor
6. Enter the reply: Remember to review the examples from today's lecture.
7. Click Reply
8. Verify that Reply posted. appears and the reply box is cleared
9. Verify that 1 reply shows the same text with Reply from Taylor Professor
10. Refresh the page and verify that the reply is still there

## Test 3 - Reply to a post that already has a reply

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Shared Reply Test
4. Verify that 1 reply shows: Existing reply for comparison. from Taylor Professor
5. Enter the reply: I agree with this explanation. Here is another example.
6. Click Reply
7. Verify that Reply posted. appears and the page shows 2 replies
8. Verify that the original reply is unchanged and the new reply appears below it with Reply from Alex Student
9. Log out, then log in with Email: jamie.reply61@example.com Password: TestP@ssword12!
10. Open Shared Reply Test and verify that both replies show with no changes

## Test 4 - Reject an empty reply

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Empty Reply Test
4. Leave the reply box empty
5. Verify that the Reply button is disabled and the counter shows 0/3000 characters
6. Enter three spaces
7. Verify that the Reply button is still disabled and the counter shows 3/3000 characters
8. Replace the spaces with: Valid reply
9. Verify that the Reply button becomes enabled
10. Clear the reply box and verify that the Reply button is disabled again
11. Refresh the page and verify that the post still shows 0 replies

## Test 5 - Limit replies to 3000 characters

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Reply Limit Test
4. Enter exactly 3000 lowercase a characters
5. Verify that the counter shows 3000/3000 characters
6. Try to type one more letter b
7. Verify that the b is not accepted and the counter stays at 3000/3000 characters
8. Click Reply
9. Verify that Reply posted. appears and the reply from Alex Student shows
10. Refresh the page and verify that the reply is still there

## Test 6 - Block replies while logged out

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Reply Access Test
4. Copy the web address of the post
5. Log out
6. Paste the copied address into the address bar and press Enter
7. Verify that you are sent to the Log In page and cannot see the reply box
8. Log back in with Email: alex.reply61@example.com Password: TestP@ssword12!
9. Open Reply Access Test and verify that no reply was added

## Test 7 - Block replies from a student not enrolled in the course

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Reply Access Test
4. Copy the web address of the post
5. Log out, then log in with Email: casey.reply61@example.com Password: TestP@ssword12!
6. Paste the copied address into the address bar and press Enter
7. Verify that the page shows Error: User is not enrolled in course.
8. Verify that there is no reply box or Reply button
9. Log out, then log back in with Email: alex.reply61@example.com Password: TestP@ssword12!
10. Open Reply Access Test and verify that no reply was added
