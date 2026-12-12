import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const widths = [320, 360, 390, 768, 1024, 1280, 1440, 1920]
const screenshots = [390, 1440]
export async function verifyVisuals(browser, baseURL, output) {
  await mkdir(output, { recursive: true })
  const measurements = []
  const errors = []
  const counts = {}

  async function newPage() {
    const context = await browser.newContext({
      baseURL,
      reducedMotion: 'reduce',
      locale: 'en-US',
      timezoneId: 'UTC',
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    return page
  }

  async function capture(page, name) {
    for (const theme of ['light', 'dark']) {
      await page.evaluate((mode) => {
        localStorage.setItem('eventide-theme', mode)
        document.documentElement.classList.toggle('dark', mode === 'dark')
        document.documentElement.classList.toggle('light', mode === 'light')
      }, theme)
      for (const width of widths) {
        await page.setViewportSize({ width, height: 1000 })
        await page.evaluate(() => window.scrollTo(0, 0))
        const metrics = await page.evaluate(() => ({
          document: document.documentElement.scrollWidth,
          inner: innerWidth,
          actionableOverflow: [
            ...document.querySelectorAll('button, input, select, textarea, a[href]'),
          ]
            .filter((element) => {
              const rect = element.getBoundingClientRect()
              if (rect.width < 4 || !element.checkVisibility()) return false
              return rect.right > innerWidth + 1 || rect.left < -1
            })
            .map(
              (element) =>
                element.id || element.textContent.trim().slice(0, 100) || element.tagName,
            ),
        }))
        measurements.push({ name, theme, width, ...metrics })
        if (screenshots.includes(width)) {
          await page.screenshot({
            path: `${output}/${name}-${theme}-${width}.png`,
            fullPage: true,
            animations: 'disabled',
          })
          counts[name] = (counts[name] ?? 0) + 1
        }
      }
    }
  }

  async function signIn(page, email, role) {
    await page.getByLabel('Email address', { exact: true }).fill(email)
    await page.locator('input[name="password"]').fill('Synthetic-only!123')
    await page.getByRole('button', { name: `${role} sign in`, exact: true }).click()
  }

  const user = await newPage()
  await user.goto('/')
  await capture(user, '01-user-login')
  await user.getByRole('button', { name: 'Create account', exact: true }).click()
  await user.getByRole('heading', { name: 'Create your account' }).waitFor()
  await capture(user, '02-registration')
  await user.getByRole('button', { name: 'Back to sign in' }).click()
  await signIn(user, 'viewer@example.com', 'User')
  await user.getByRole('heading', { name: 'Technology Night', exact: true }).first().waitFor()
  await capture(user, '03-discover')
  await user
    .getByRole('button', { name: 'Choose tickets for Technology Night', exact: true })
    .first()
    .click()
  await user.getByRole('dialog').waitFor()
  await capture(user, '04-checkout')
  await user.getByRole('button', { name: 'Close checkout' }).click()
  await user.getByRole('navigation').getByText('My Tickets', { exact: true }).click()
  await user.getByRole('heading', { name: 'Quantum Futures' }).waitFor()
  await capture(user, '05-tickets')
  await user
    .getByRole('button', { name: /User Account/ })
    .or(user.getByRole('link', { name: /User Account/ }))
    .click()
  await user.getByText('Demo Viewer', { exact: true }).waitFor()
  await capture(user, '06-profile')
  await user.getByRole('button', { name: 'Edit profile' }).click()
  await user.getByRole('button', { name: 'Save profile' }).waitFor()
  await capture(user, '07-edit-profile')
  const admin = await newPage()
  await admin.goto('/admin/login')
  await admin.getByRole('button', { name: 'Admin sign in', exact: true }).waitFor()
  await capture(admin, '08-admin-login')
  await signIn(admin, 'organizer@example.com', 'Admin')
  await admin.getByRole('heading', { name: 'Complete your profile' }).waitFor()
  await capture(admin, '09-admin-profile')
  await admin.getByLabel('Full name').fill('Demo Organizer')
  await admin.getByRole('button', { name: 'Save and continue' }).click()
  await admin.getByRole('heading', { name: 'Event management' }).waitFor()
  await admin.getByRole('heading', { name: 'Technology Night', exact: true }).waitFor()
  await capture(admin, '10-admin-events')
  await admin.getByRole('button', { name: 'Edit Technology Night', exact: true }).click()
  await admin.getByRole('heading', { name: 'Edit event', exact: true }).waitFor()
  await capture(admin, '11-edit-event')
  assert.equal(errors.length, 0, errors.join('\n'))
  const overflow = measurements.filter(
    (item) => item.document > item.inner || item.actionableOverflow.length,
  )
  await writeFile(
    `${output}/layout.json`,
    JSON.stringify({ measurements, overflow, counts, errors }, null, 2),
  )
  assert.equal(overflow.length, 0, JSON.stringify(overflow))
  return {
    screenshots: Object.values(counts).reduce((sum, count) => sum + count, 0),
    layouts: measurements.length,
  }
}
