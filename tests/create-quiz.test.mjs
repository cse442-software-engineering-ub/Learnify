import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

let server, browser, baseURL
before(async () => {
  server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  baseURL = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  })
})
after(async () => {
  await browser?.close()
  await server?.close()
})

async function openQuiz(t, { login = false, harness = false, mobile = false } = {}) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [], 'No browser runtime errors')
  })
  let loggedIn = !login
  // This is a frontend suite: session and login APIs use confirmed student fixtures.
  await page.route('**/api/**', async (route) => {
    const endpoint = new URL(route.request().url()).pathname.split('/').pop()
    if (endpoint === 'login.php') {
      assert.equal(route.request().method(), 'POST')
      assert.equal(route.request().postDataJSON().email, 'student@example.test')
      loggedIn = true
      return route.fulfill({ json: { message: 'Login successful' } })
    }
    if (endpoint === 'get_user_info.php') {
      return route.fulfill({ status: loggedIn ? 200 : 401, json: loggedIn
        ? { user_info: { user_id: 1, role: 'Student', confirmed: true, first_name: 'Test', last_name: 'Student' } }
        : { error: 'Not authenticated' } })
    }
    return route.fulfill({ json: { notes: [], course_enrollment: [], events: [] } })
  })
  if (login) {
    await page.goto(`${baseURL}/#/create-quiz`)
    await page.getByLabel('Email:').fill('student@example.test')
    await page.getByLabel('Password:', { exact: true }).fill('Fixture-password-123')
    await page.getByRole('button', { name: 'Log In', exact: true }).click()
    await page.waitForURL('**/#/home')
  }
  await page.goto(harness ? `${baseURL}/tests/fixtures/create-quiz.html` : `${baseURL}/#/create-quiz`)
  await page.getByLabel('TITLE').waitFor()
  return page
}

const question = (page, number) => page.getByRole('region', { name: `Question ${number}`, exact: true })
async function fillQuestion(page, number, { text = `Question ${number} text`, choices = ['First', 'Second', 'Third', 'Fourth'], correct = 0 } = {}) {
  const card = question(page, number)
  await card.getByLabel('Question', { exact: true }).fill(text)
  while (await card.getByRole('textbox', { name: /^Option / }).count() > choices.length) {
    await card.getByRole('button', { name: /^Remove option / }).last().click()
  }
  for (const [index, choice] of choices.entries()) {
    await card.getByRole('textbox', { name: `Option ${String.fromCharCode(65 + index)}`, exact: true }).fill(choice)
  }
  await card.getByRole('radio').nth(correct).check()
}
async function snapshotQuestion(page, number) {
  return question(page, number).evaluate((card) => ({
    text: card.querySelector('input:not([type=radio])').value,
    choices: Array.from(card.querySelectorAll('input[aria-label^="Option "]'), (input) => input.value),
    checked: Array.from(card.querySelectorAll('input[type=radio]'), (input) => input.checked),
  }))
}

test('1: logged-in student sees usable quiz creation fields and controls', async (t) => {
  const page = await openQuiz(t, { login: true })
  for (const label of ['TITLE', 'Description', 'Course']) assert.equal(await page.getByLabel(label).isEditable(), true)
  const card = question(page, 1)
  assert.equal(await card.getByLabel('Question', { exact: true }).isEditable(), true)
  assert.equal(await card.getByRole('textbox', { name: /^Option / }).count(), 4)
  assert.equal(await card.getByRole('radio').count(), 4)
  for (const name of ['Add Question', 'Create Quiz']) assert.equal(await page.getByRole('button', { name, exact: true }).isEnabled(), true)
})

test('2: four-choice and two-choice questions preserve independent values and selections', async (t) => {
  const page = await openQuiz(t)
  await fillQuestion(page, 1, { correct: 2 })
  const first = await snapshotQuestion(page, 1)
  await page.getByRole('button', { name: 'Add Question', exact: true }).click()
  await fillQuestion(page, 2, { choices: ['Yes', 'No'], correct: 1 })
  assert.deepEqual(await snapshotQuestion(page, 1), first)
  assert.deepEqual(await snapshotQuestion(page, 2), { text: 'Question 2 text', choices: ['Yes', 'No'], checked: [false, true] })
  assert.equal(await question(page, 1).isVisible(), true)
  assert.equal(await question(page, 2).isVisible(), true)
})

test('3: removing a completed question preserves the remaining question', async (t) => {
  const page = await openQuiz(t)
  await fillQuestion(page, 1)
  await page.getByRole('button', { name: 'Add Question', exact: true }).click()
  await fillQuestion(page, 2, { choices: ['Keep A', 'Keep B'], correct: 1 })
  const remaining = await snapshotQuestion(page, 2)
  await page.getByRole('button', { name: 'Delete question 1', exact: true }).click()
  assert.equal(await page.getByRole('heading', { name: /^Question \d+$/ }).count(), 1)
  assert.deepEqual(await snapshotQuestion(page, 1), remaining)
  assert.equal(await page.locator('input').evaluateAll((inputs) => inputs.some((input) => input.value === 'Question 1 text')), false)
})

test('4: selecting another correct answer clears the previous selection', async (t) => {
  const page = await openQuiz(t)
  const radios = question(page, 1).getByRole('radio')
  await radios.nth(0).check()
  assert.equal(await radios.nth(0).isChecked(), true)
  await radios.nth(3).check()
  assert.deepEqual((await snapshotQuestion(page, 1)).checked, [false, false, false, true])
})

test('5: at least three questions retain insertion order and their choices', async (t) => {
  const page = await openQuiz(t)
  const saved = []
  for (let number = 1; number <= 4; number++) {
    if (number > 1) await page.getByRole('button', { name: 'Add Question', exact: true }).click()
    await fillQuestion(page, number, { choices: [`${number} A`, `${number} B`], correct: number % 2 })
    saved.push(await snapshotQuestion(page, number))
  }
  assert.deepEqual(await page.getByRole('heading', { name: /^Question \d+$/ }).allTextContents(), ['Question 1', 'Question 2', 'Question 3', 'Question 4'])
  for (let number = 1; number <= 4; number++) assert.deepEqual(await snapshotQuestion(page, number), saved[number - 1])
})

test('6: special characters remain exactly as typed after adding another question', async (t) => {
  const page = await openQuiz(t)
  const special = "Student's pre-test & review — café <math>"
  for (const label of ['TITLE', 'Description', 'Course']) await page.getByLabel(label).fill(special)
  await fillQuestion(page, 1, { text: special, choices: [special, "A&B's answer-choice"], correct: 1 })
  const first = await snapshotQuestion(page, 1)
  await page.getByRole('button', { name: 'Add Question', exact: true }).click()
  for (const label of ['TITLE', 'Description', 'Course']) assert.equal(await page.getByLabel(label).inputValue(), special)
  assert.deepEqual(await snapshotQuestion(page, 1), first)
  assert.equal(await question(page, 2).getByLabel('Question', { exact: true }).isEditable(), true)
})

test('Create Quiz collects complete quiz data and correct answers through onCreate', async (t) => {
  const page = await openQuiz(t, { harness: true })
  await page.getByLabel('TITLE').fill("Student's quiz & review")
  await page.getByLabel('Description').fill('Pre-test description')
  await page.getByLabel('Course').fill('CSE-442')
  await fillQuestion(page, 1, { choices: ['A & B', "It's C"], correct: 1 })
  await page.getByRole('button', { name: 'Add Question', exact: true }).click()
  await fillQuestion(page, 2, { correct: 2 })
  await page.getByRole('button', { name: 'Create Quiz', exact: true }).click()
  await page.getByRole('status').waitFor()
  assert.deepEqual(await page.evaluate(() => window.collectedQuiz), {
    title: "Student's quiz & review", description: 'Pre-test description', course: 'CSE-442', visibility: 'public', no_questions: 2,
    questions: [
      { question_order: 1, body: 'Question 1 text', type: 'multiple', answers: [
        { answer_order: 1, body: 'A & B', is_correct: false }, { answer_order: 2, body: "It's C", is_correct: true },
      ] },
      { question_order: 2, body: 'Question 2 text', type: 'multiple', answers: ['First', 'Second', 'Third', 'Fourth'].map((body, index) => ({ answer_order: index + 1, body, is_correct: index === 2 })) },
    ],
  })
  assert.equal(await page.getByLabel('TITLE').inputValue(), "Student's quiz & review")
  await page.getByLabel('TITLE').fill('Updated quiz')
  assert.equal(await page.getByRole('status').count(), 0)
})

test('invalid submission is blocked until course, questions and correct answers are complete', async (t) => {
  const page = await openQuiz(t, { harness: true })
  const submit = page.getByRole('button', { name: 'Create Quiz', exact: true })
  await submit.click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.getByLabel('Course').getAttribute('aria-invalid'), 'true')
  assert.equal(await page.evaluate(() => window.collectedQuiz), undefined)
  await page.getByLabel('TITLE').fill('Validation quiz')
  await page.getByLabel('Course').fill('CSE 442')
  await fillQuestion(page, 1, { choices: ['Yes', 'No'], correct: 1 })
  await question(page, 1).getByRole('button', { name: '+Add Option', exact: true }).click()
  await submit.click()
  assert.equal(await page.evaluate(() => window.collectedQuiz), undefined)
  await question(page, 1).getByRole('textbox', { name: 'Option C', exact: true }).fill('Maybe')
  // Removing the selected answer must clear its selection and block submission.
  await question(page, 1).getByRole('button', { name: 'Remove option B', exact: true }).click()
  await submit.click()
  assert.equal(await page.evaluate(() => window.collectedQuiz), undefined)
  await question(page, 1).getByRole('radio').nth(0).check()
  await submit.click()
  await page.getByRole('status').waitFor()
  assert.equal((await page.evaluate(() => window.collectedQuiz)).no_questions, 1)
})

test('mobile form remains usable without horizontal overflow', async (t) => {
  const page = await openQuiz(t, { mobile: true })
  await fillQuestion(page, 1)
  await page.getByRole('button', { name: 'Add Question', exact: true }).click()
  await fillQuestion(page, 2, { choices: ['Yes', 'No'] })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
  assert.equal(await page.getByRole('button', { name: 'Create Quiz', exact: true }).isEnabled(), true)
})
