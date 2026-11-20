# Task 242: URLs in discussion posts/replies aren't clickable links

[Back to the README](../README.md)

Web addresses that start with `http://` or `https://` in a discussion post's
body or in a reply show as links. Each link opens in a new tab with
`rel="noopener noreferrer"`. Everything else, including HTML, stays plain text.
Post titles never become links. No backend changes are needed.

## Test 1 - Existing reply with a link is now clickable

1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion and select CSE 100
4. Open the post titled Professor Reply Test
5. Find the reply that starts with [test] link check
6. Verify that https://example.com in that reply is shown as a link and the rest of the reply is plain text
7. Right-click the link, choose Inspect, and verify the a element has target="_blank" and rel="noopener noreferrer"
8. Click the link and verify https://example.com opens in a new tab and Professor Reply Test stays open in the original tab

## Test 2 - Link in a post body

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion and select CSE 100
4. Click New Post, enter the title Link Test and the body: Read the syllabus at https://www.buffalo.edu before class.
5. Click Post and open the post titled Link Test
6. Verify that https://www.buffalo.edu is a link and Read the syllabus at and before class. are plain text
7. Click the link and verify https://www.buffalo.edu opens in a new tab

## Test 3 - Reply with a link as a student

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Link Test
4. Enter the reply: Lecture notes are at https://www.buffalo.edu/news.html
5. Click Reply
6. Verify that Reply posted. appears and the reply from Alex Student shows https://www.buffalo.edu/news.html as a link
7. Click the link and verify it opens in a new tab
8. Refresh the page and verify that the link is still clickable

## Test 4 - Reply with a link as a professor

1. Open the Log In page.
2. Log in with Email: taylor.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Link Test
4. Enter the reply: Office hours sign-up: https://example.com/office-hours
5. Click Reply
6. Verify that Reply posted. appears and the reply from Taylor Professor shows https://example.com/office-hours as a link
7. Log out, then log in with Email: jamie.reply61@example.com Password: TestP@ssword12!
8. Open Link Test and verify that the links in both replies are clickable

## Test 5 - Several links and punctuation

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Link Test
4. Enter the reply: See https://www.buffalo.edu, http://example.com. (also https://example.org/page?id=5)
5. Click Reply
6. Verify that all three addresses are separate links
7. Hover over each link and verify the address in the bottom corner of the browser does not include the comma, the period or the closing bracket

## Test 6 - Long link and line breaks

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and click New Post
4. Enter the title Long Link Test and a body with three lines: First line, then https://example.com/ followed by 100 lowercase a characters, then Last line
5. Click Post and open the post titled Long Link Test
6. Verify that the three lines stay on separate lines and the long address is one link
7. Press F12, click the phone icon to set the width to 375 px, and verify that the long link wraps inside the post with no sideways scroll

## Test 7 - Unsafe or incomplete addresses are not links

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and open the post titled Link Test
4. Enter the reply: javascript:alert(1) and www.buffalo.edu and buffalo.edu
5. Click Reply
6. Verify that Reply posted. appears and the whole reply is plain text with no links
7. Click on each part of the reply and verify that nothing happens, with no pop-up and no page change

## Test 8 - HTML in a post is shown as text

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and click New Post
4. Enter the title HTML Test and the body: <a href="https://example.com">click me</a> <b>bold</b>
5. Click Post and open the post titled HTML Test
6. Verify that the body shows the tags exactly as typed, including <a href= and <b>, and that bold is not shown in bold
7. Verify that only https://example.com inside the text is a link and click me is plain text

## Test 9 - Links in a post title stay plain text

1. Open the Log In page.
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click Discussion, select CSE 100 and click New Post
4. Enter the title Title https://www.buffalo.edu and the body: Body text
5. Click Post
6. On the CSE 100 board, click the post title and verify it opens the post, not buffalo.edu
7. On the post page, verify that the title is plain text and not a link
