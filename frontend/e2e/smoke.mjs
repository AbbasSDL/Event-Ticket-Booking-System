import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { verifyVisuals } from './visual.mjs'

const require = createRequire(import.meta.url)
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const output = fileURLToPath(new URL('../test-results/browser/', import.meta.url))
const automatedRules = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const password = 'Synthetic-only!123'

async function availablePort() {
  const server = createServer()
  await new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(0, '127.0.0.1', done)
  })
  const address = server.address()
  await new Promise((done) => server.close(done))
  return address.port
}

async function waitForApi(baseURL, server) {
  for (let attempt = 0; attempt < 40 && server.exitCode === null; attempt += 1) {
    try {
      if ((await fetch(baseURL)).ok) return
    } catch {
      // Uvicorn is still starting.
    }
    await new Promise((done) => setTimeout(done, 250))
  }
  throw new Error('The browser test API did not start.')
}

async function signIn(page, email, role) {
  await page.getByLabel('Email address', { exact: true }).fill(email)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole('button', { name: `${role} sign in`, exact: true }).click()
}

async function audit(page, label, results) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  const result = await page.evaluate(
    (tags) => window.axe.run({ runOnly: { type: 'tag', values: tags } }),
    automatedRules,
  )
  results.push({
    label,
    violations: result.violations.map(({ id, impact, nodes }) => ({
      id,
      impact,
      targets: nodes.map((node) => node.target),
    })),
    checksNeedingReview: result.incomplete.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target),
    })),
  })
}

async function userJourney(browser, baseURL, audits) {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto('/')
  await audit(page, 'user login, light', audits)
  const userTab = page.getByRole('tab', { name: 'User' })
  await userTab.focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('heading', { name: 'Admin sign in' }).waitFor()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('heading', { name: 'User sign in' }).waitFor()

  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await audit(page, 'registration, light', audits)
  const email = 'browser-attendee@example.com'
  await page.getByLabel('Full name', { exact: true }).fill('Browser Attendee')
  const phone = page.getByLabel('Phone number', { exact: true })
  await page.getByText('+91', { exact: true }).waitFor()
  await phone.fill('5123456789')
  await phone.press('0')
  assert.equal(await phone.inputValue(), '5123456789')
  const gender = page.getByRole('combobox', { name: 'Gender (optional)' })
  const choices = await gender.locator('option[value]:not([value=""])').allTextContents()
  assert.deepEqual(choices, ['Male', 'Female', 'Other'])
  await gender.selectOption('Other')
  await page.getByLabel('Email address', { exact: true }).fill(email)
  const passwordField = page.locator('input[name="password"]')
  await passwordField.fill('Password123456789!')
  await page.getByRole('button', { name: 'Create your account', exact: true }).click()
  await page.getByText('Choose a less predictable password or use a passphrase.').waitFor()
  assert.equal(await phone.getAttribute('aria-invalid'), 'true')
  await phone.evaluate((input) => {
    const clipboard = new DataTransfer()
    clipboard.setData('text/plain', '+91 98765-02468')
    input.select()
    input.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }),
    )
  })
  assert.equal(await phone.inputValue(), '9876502468')
  await passwordField.fill(password)
  await page.getByRole('button', { name: 'Show password' }).click()
  assert.equal(await page.locator('input[name="password"]').getAttribute('type'), 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await page.getByRole('button', { name: 'Create your account', exact: true }).click()
  await page.getByText('Account created. You can now sign in.').waitFor()
  await signIn(page, email, 'User')

  const events = page.getByRole('region', { name: 'Events', exact: true })
  await events.getByRole('heading', { name: 'Technology Night' }).waitFor()
  await page.route('**/api/events', (route) => route.fulfill({ status: 503 }), { times: 1 })
  await page.reload()
  await page.getByRole('button', { name: 'Try again' }).click()
  await events.getByRole('heading', { name: 'Technology Night' }).waitFor()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.locator('html.dark').waitFor({ state: 'attached' })
  await page.getByRole('link', { name: 'Discover', exact: true }).evaluate(async (link) => {
    await Promise.all(link.getAnimations().map((animation) => animation.finished))
  })
  await audit(page, 'event discovery, dark', audits)
  await page.getByRole('button', { name: 'Quantum', exact: true }).click()
  await events.getByRole('heading', { name: 'Quantum Futures' }).waitFor()
  await events.getByRole('heading', { name: 'Technology Night' }).waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'All', exact: true }).click()
  const search = page.getByRole('searchbox')
  await search.fill('No matching event')
  await page.getByRole('button', { name: 'Search events' }).click()
  await page.getByText('No events found.').waitFor()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await events.getByRole('heading', { name: 'Technology Night' }).waitFor()

  const carousel = page.getByRole('region', { name: 'Featured events' })
  await carousel.getByRole('button', { name: 'Next featured event' }).focus()
  await page.keyboard.press('ArrowRight')
  await carousel.getByRole('heading', { name: 'Applied AI Forum' }).waitFor()
  assert.equal(await carousel.getByRole('button', { name: 'Play featured events' }).count(), 1)

  const trigger = events.getByRole('button', { name: 'Choose tickets for Technology Night' })
  await trigger.click()
  const checkout = page.getByRole('dialog')
  await checkout.waitFor()
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'ticket-quantity')
  await checkout.getByRole('button', { name: 'Confirm demo booking' }).focus()
  await page.keyboard.press('Tab')
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
    'Close checkout',
  )
  await page.keyboard.press('Escape')
  await checkout.waitFor({ state: 'hidden' })
  assert.equal(await trigger.evaluate((button) => document.activeElement === button), true)
  await trigger.click()
  const quantity = checkout.getByLabel('Number of tickets')
  const submit = checkout.getByRole('button', { name: 'Confirm demo booking' })
  assert.equal(await quantity.inputValue(), '1')
  await quantity.clear()
  for (const invalidQuantity of ['0', '-1', '1.5', '1e1']) {
    await quantity.fill(invalidQuantity)
    assert.equal(await quantity.inputValue(), '')
    assert.equal(await submit.isDisabled(), true)
  }
  await quantity.fill('21')
  assert.equal(await submit.isDisabled(), true)
  await quantity.fill('2')
  await checkout.getByText('₹2,469.00', { exact: true }).first().waitFor()
  await checkout.getByLabel('Payment method').selectOption('demo_upi')
  await audit(page, 'checkout, dark', audits)
  await submit.click()
  await page.getByRole('button', { name: 'View My Tickets' }).click()
  await page.getByRole('heading', { name: 'My Tickets' }).waitFor()
  await page.getByText('Total ₹2,469.00', { exact: true }).waitFor()
  await page.getByText('Demo payment: UPI').waitFor()
  assert.match(page.url(), /\/user\/tickets$/)

  await page.goBack()
  await events.getByRole('heading', { name: 'Technology Night' }).waitFor()
  await page.goForward()
  await page.getByRole('heading', { name: 'My Tickets' }).waitFor()
  await page.reload()
  await page.getByText('Demo payment: UPI').waitFor()
  const cancel = page.getByRole('button', { name: 'Cancel ticket for Technology Night' })
  await cancel.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Go back' }).click()
  await cancel.click()
  await page.getByRole('button', { name: 'Confirm cancellation' }).click()
  await page.getByText('Booking cancelled.', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Clear cancelled tickets' }).click()
  await page.getByRole('button', { name: 'Hide cancelled tickets' }).click()
  await page.getByText('You do not have any tickets yet.').waitFor()

  await page.getByRole('link', { name: 'User Account' }).click()
  await page.getByRole('button', { name: 'Edit profile' }).click()
  assert.equal(await gender.inputValue(), 'Other')
  await page.getByLabel('Full name', { exact: true }).fill('Browser Attendee Updated')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await page.getByText('Browser Attendee Updated').waitFor()
  await audit(page, 'user profile, dark', audits)

  const secondTab = await context.newPage()
  await secondTab.goto('/')
  await secondTab.getByRole('region', { name: 'Events', exact: true }).waitFor()
  await secondTab.goto('/user/tickets')
  await secondTab.getByText('You do not have any tickets yet.').waitFor()
  await page.bringToFront()

  await page.route(
    '**/api/auth/profile',
    (route) =>
      route.continue({
        headers: {
          ...route.request().headers(),
          authorization: 'Bearer invalid-browser-test-session',
        },
      }),
    { times: 1 },
  )
  await page.reload()
  await page.getByText('Your session expired or is invalid. Please sign in again.').waitFor()
  await secondTab.getByRole('heading', { name: 'User sign in' }).waitFor()
  await secondTab.reload()
  await secondTab.getByRole('heading', { name: 'User sign in' }).waitFor()
  await context.close()
}

async function adminJourney(browser, baseURL, audits, scratch) {
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 844 } })
  const page = await context.newPage()
  await page.goto('/admin/home')
  await page.getByRole('heading', { name: 'Admin sign in' }).waitFor()
  const secondTab = await context.newPage()
  await secondTab.goto('/admin/login')
  await secondTab.getByRole('heading', { name: 'Admin sign in' }).waitFor()
  await page.bringToFront()

  await signIn(page, 'viewer@example.com', 'Admin')
  await page.getByText('This account does not have admin access.').waitFor()
  await signIn(page, 'qa-organizer@example.com', 'Admin')
  await page.getByRole('heading', { name: 'Complete your profile' }).waitFor()
  await secondTab.getByRole('heading', { name: 'Complete your profile' }).waitFor()
  await page.getByLabel('Full name', { exact: true }).fill('QA Organizer')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.getByRole('heading', { name: 'Event management' }).waitFor()
  await secondTab.getByRole('heading', { name: 'Event management' }).waitFor()
  await audit(page, 'admin dashboard, light', audits)

  await page.getByLabel('Event page link').fill('https://events.example.com/eventide-demo')
  await page.getByRole('button', { name: 'Import details' }).click()
  await page.getByText('Event details imported.', { exact: false }).waitFor()
  assert.equal(
    await page.getByLabel('Event name', { exact: true }).inputValue(),
    'Browser Verification Conference',
  )
  const seats = page.getByLabel('Seats available', { exact: true })
  for (const invalidCount of ['2.5', '0', '-1']) {
    await seats.fill(invalidCount)
    assert.equal(await seats.inputValue(), '')
  }
  await seats.fill('25')
  await page.getByLabel('Image URL', { exact: true }).fill('https://events.example.com/poster.png')
  await page.getByRole('button', { name: 'Create event', exact: true }).click()
  await page.getByText('Event created.', { exact: true }).waitFor()
  const name = 'Browser Verification Conference'
  const poster = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name, exact: true }) })
    .locator('img[src^="/media/events/"]')
  const posterURL = await poster.getAttribute('src')
  const posterResponse = await page.request.get(posterURL)
  assert.equal(posterResponse.headers()['content-type'], 'image/png')

  await page.getByRole('button', { name: `Edit ${name}` }).click()
  await page.getByLabel('Event name', { exact: true }).fill('Updated Browser Conference')
  const image = await readFile(join(scratch, 'media', 'events', 'sample.png'))
  await page
    .getByLabel('Upload event image')
    .setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: image })
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Event updated.', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Delete Updated Browser Conference' }).click()
  const confirmation = page.getByRole('dialog')
  await audit(page, 'admin deletion confirmation, light', audits)
  await confirmation.getByRole('button', { name: 'Go back' }).click()
  await page.getByRole('button', { name: 'Delete Updated Browser Conference' }).click()
  await confirmation.getByRole('button', { name: 'Delete event', exact: true }).click()
  await page.getByText('Updated Browser Conference deleted.', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('heading', { name: 'User sign in' }).waitFor()
  await secondTab.getByRole('heading', { name: 'Admin sign in' }).waitFor()
  await context.close()
}

const scratch = await mkdtemp(join(tmpdir(), 'eventide-browser-'))
const port = await availablePort()
const baseURL = `http://127.0.0.1:${port}`
const python = process.env.EVENTIDE_TEST_PYTHON ?? resolve(backend, '.venv/bin/python')
await mkdir(output, { recursive: true })
const server = spawn(
  python,
  [
    '-m',
    'uvicorn',
    'browser_fixture:app',
    '--app-dir',
    join(backend, 'tests'),
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--no-access-log',
  ],
  {
    cwd: scratch,
    env: {
      ...process.env,
      PYTHONPATH: backend,
      EVENTIDE_VALIDATION_DIR: scratch,
      EVENTIDE_VALIDATION_DIST: dist,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  },
)

const serverClosed = new Promise((done) => server.once('close', done))
const serverError = new Promise((_done, fail) => server.once('error', fail))
try {
  await Promise.race([waitForApi(baseURL, server), serverError])
  const channel = process.env.EVENTIDE_BROWSER_CHANNEL
  const browser = await chromium.launch(channel ? { channel } : {})
  const audits = []
  try {
    await userJourney(browser, baseURL, audits)
    await adminJourney(browser, baseURL, audits, scratch)
    const summary = await verifyVisuals(browser, baseURL, output)
    assert.equal(audits.filter((test) => test.violations.length).length, 0, JSON.stringify(audits))
    console.log(
      `Two browser journeys passed. ${summary.screenshots} screenshots, ${summary.layouts} layout checks, ${audits.length} axe scans.`,
    )
  } finally {
    await writeFile(join(output, 'axe.json'), JSON.stringify(audits, null, 2))
    await browser.close()
  }
} finally {
  server.kill()
  await serverClosed
  await rm(scratch, { recursive: true, force: true })
}
