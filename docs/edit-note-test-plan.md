# Edit note frontend task tests

Use Chrome on a build of `246_implement_edit_note_frontend_button` deployed with the existing note APIs. Sign in with a test account and create a disposable note titled `# Edit QA` with body `Original body`. Use Chrome DevTools Network to inspect the requests from the editor.

## Save Markdown from Home

1. On Home, click **Edit** on `# Edit QA` under Recent Notes.
2. Verify that Edit Note opens with the literal title `# Edit QA` and the body prefilled as `Original body`.
3. Replace the body with the following text.

   ```markdown
   # Class notes

   This is **bold**, *italic*, and ***both***.

   1. First
   2. Second

   - Review
   - Practice

   [University at Buffalo](https://www.buffalo.edu)
   ```

4. Verify the preview shows a heading, the three emphasis styles, both lists, and a clickable link. Click **Save Changes**.
5. Verify that the browser sends a PATCH request to `api/update_note.php` with the test note's numeric `note_id`, title `# Edit QA`, and the exact body above. Verify HTTP 200 and the message **Note updated successfully.** in the editor.
6. Click **Back to Home**, then **View note** on the same card. Verify that the title still shows the hash as plain text and the saved body displays the formatting from step 4.

## Save a blank body from My Notes

1. In My Notes, click **Edit** on `# Edit QA`.
2. Clear **Body** and click **Save Changes**. Verify the PATCH payload includes `"body": ""` and the editor displays **Note updated successfully.**
3. Click **Back to Notes** and reopen the editor for the same note. Verify that Body and Preview are empty.

## Check the length limit and discard an unsaved edit

1. Open the blank note from My Notes. In the Chrome Console run `copy('a'.repeat(4001))`. Paste the copied text into **Body**.
2. Verify that the counter displays **4001 / 4000 characters**, **Save Changes** is disabled, and no PATCH request appears.
3. Remove one character. Verify that the counter displays **4000 / 4000 characters** and **Save Changes** is enabled.
4. Click **Back to Notes** without saving, then reopen the note and verify that Body is still blank.

## Check mobile layout and a failed save

1. In Chrome's Device Toolbar set the viewport to 320 × 812 pixels. Open the editor and verify that the title, body, preview, save button, and back link are accessible with vertical scrolling and the page fits the viewport width.
2. Enter `Retry this edit` in **Body**. In DevTools Network select **Offline**, then click **Save Changes**.
3. Verify an error appears, the draft still reads `Retry this edit`, and **Save Changes** is enabled again.
4. Restore the Network setting to **No throttling** and click **Save Changes**. Verify that the success message appears and the saved body reads `Retry this edit` after reopening the editor.

## Rename the note and check title validation

1. Open `# Edit QA` from My Notes and clear **Title**. Verify that **Enter a note title.** appears and **Save Changes** is disabled. Repeat with three spaces.
2. In the Chrome Console run `copy('a'.repeat(101))`. Paste into **Title** and verify that **Use 100 characters or fewer.** appears and **Save Changes** stays disabled.
3. Replace the title with `# Renamed **QA**`. Verify that Preview updates immediately, displays the hash and asterisks literally, and still shows the body. Click **Save Changes** and verify the PATCH includes that exact title and the existing body.
4. Return to My Notes and open the renamed note. Verify the title displays the hash and asterisks as plain text and the body still reads `Retry this edit`.
