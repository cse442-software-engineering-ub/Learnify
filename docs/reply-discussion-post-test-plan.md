# User story 61: Reply to a Class Discussion Post

[Back to the README](../README.md)

## Description

On a class discussion post (`/#/discussion_pages/:courseId/:postId`), a signed-in
student or professor who belongs to the class can write a reply in the
**Reply as _Name_** box and press **Reply**. The reply is sent to
`POST api/post_discussion_reply.php` (see [API contracts](api-contracts.md#discussion-post-replies)).
After a successful submission, the box clears, **Reply posted.** is shown, and
the post and its replies are reloaded from the server. The new reply appears
under the post with its text, author name, and **Just now**.

The **Reply** button stays disabled while the box is empty or holds only
spaces. Replies are limited to 3000 characters. A failed submission keeps the
typed text and shows an error. If the session has expired, the student is sent
to the Login page.

## Prerequisites

- Open the Learnify website.
- Make sure the test accounts exist:
  - Student: RegisteredStudent1 / TestP@ssword12!
  - A second student, RegisteredStudent2, enrolled in the same class.
  - A professor account that teaches the class.
- Make sure the class has at least one discussion post with no replies, and one
  discussion post that already has replies.
- The `post_discussion_reply.php` backend endpoint must be deployed.

## Happy Path Tests

### Test 1 – Successfully reply as a student

**Input:** A logged-in student opens a discussion post in a class they joined.

**Steps:**

1. Log in to RegisteredStudent1.
2. Go to the discussion page for a class the student has joined.
3. Open an existing discussion post.
4. Enter the reply: "This example helped me understand the topic."
5. Click **Reply**.
6. Verify that the reply appears under the correct discussion post.
7. Verify that the reply shows the correct text and "Reply from" the student's name.
8. Refresh the page and verify that the reply is still displayed.

**Expected Output:** The reply appears under the post with the student's name
and the entered text, the reply count increases by one, and the reply is still
there after refreshing.

### Test 2 – Successfully reply as a professor

**Input:** A logged-in professor opens a discussion post in a class they teach.

**Steps:**

1. Log in to the professor test account.
2. Go to the discussion page for a class the professor teaches.
3. Open an existing discussion post.
4. Enter the reply: "Here is some additional information to help explain this topic."
5. Click **Reply**.
6. Verify that the reply appears under the correct discussion post.
7. Verify that the reply shows the correct text and "Reply from" the professor's name.
8. Refresh the page and verify that the reply is still displayed.

**Expected Output:** The reply appears under the post with the professor's name
and the entered text, and it is still there after refreshing.

### Test 3 – View a reply from another class member

**Input:** A reply submitted by one class member, viewed by another.

**Steps:**

1. Log in to RegisteredStudent1.
2. Open a discussion post in a class the student has joined.
3. Submit a reply to the post.
4. Log out.
5. Log in to RegisteredStudent2 (or the professor) in the same class.
6. Open the same discussion post.
7. Verify that the reply is visible.
8. Verify that its text and author match the reply submitted by RegisteredStudent1.

**Expected Output:** The second account sees the reply with the same text and
"Reply from" RegisteredStudent1's name.

### Test 4 – Reply to a post that already has replies

**Input:** A discussion post that already has one or more replies.

**Steps:**

1. Log in to a student or professor test account.
2. Go to a class discussion page the account can access.
3. Open a post that already has replies and note the existing replies.
4. Enter and submit a new reply.
5. Verify that the new reply appears under the post, after the existing replies.
6. Verify that the existing replies remain visible and unchanged.
7. Verify that the original discussion post's title and body are unchanged.

**Expected Output:** The new reply is added at the end of the list, the reply
count increases by one, and the existing replies and original post are unchanged.

## Unhappy Path Tests

### Test 5 – Try to submit an empty reply

**Input:** An empty reply, then a reply containing only spaces.

**Steps:**

1. Log in to a student or professor test account.
2. Open a class discussion post.
3. Leave the reply box empty.
4. Try to click **Reply**.
5. Verify that the button is disabled and no reply is posted.
6. Enter only spaces in the reply box.
7. Try to click **Reply** again.
8. Verify that the button is still disabled and no reply is posted.

**Expected Output:** The **Reply** button cannot be used, the reply count does
not change, and no empty or spaces-only reply appears.

### Test 6 – Try to reply while logged out

**Input:** A copied discussion post URL opened after logging out.

**Steps:**

1. Log in to RegisteredStudent1.
2. Open a class discussion post and copy its URL.
3. Log out.
4. Open the copied URL.
5. Verify that the visitor is sent to the Login page and cannot submit a reply.
6. Log back in to RegisteredStudent1.
7. Open the same discussion post.
8. Verify that no reply was added during the logged-out attempt.

**Expected Output:** The logged-out visitor is redirected to Login without
seeing the reply box, and the post's replies are unchanged after logging back in.

### Test 7 – Session expires before submitting

**Input:** A reply submitted after the session was ended in another tab.

**Steps:**

1. Log in to RegisteredStudent1.
2. Open a class discussion post and type a reply.
3. Log out in another browser tab.
4. Return to the original tab and click **Reply**.

**Expected Output:** The reply is rejected, the student is redirected to the
Login page, and no reply is added to the post.

### Test 8 – Reply fails on the server

**Input:** A reply request that receives a server error (mocked response or
test environment).

**Steps:**

1. Log in to RegisteredStudent1.
2. Open a class discussion post.
3. Simulate a failure for `post_discussion_reply.php`.
4. Enter a reply and click **Reply**.

**Expected Output:** "Error: Reply could not be posted. Please try again." is
displayed, the typed reply stays in the box, no false success message is shown,
and no new reply appears.
