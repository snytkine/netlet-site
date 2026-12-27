/** Tests the question about Google Analytics in a real Chrome. Google's script is replaced by a stub. */
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import axe from 'axe-core'
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core'
import { preview, type PreviewServer } from 'vite'
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest'
import { addAnalytics } from './analytics'

const ID = 'G-TEST123456'
/** Sets the cookies that Google Analytics sets. */
const STUB = `document.cookie = '_ga=1; path=/'; document.cookie = '_ga_TEST123456=1; path=/'`

let folder = ''
let server: PreviewServer
let browser: Browser
let origin = ''

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'netlet-consent-'))
  cpSync(inject('siteFolder'), folder, { recursive: true })
  addAnalytics(folder, ID)
  server = await preview({
    configFile: false,
    logLevel: 'silent',
    build: { outDir: folder },
    preview: { host: '127.0.0.1', port: 4320 },
  })
  origin = new URL(server.resolvedUrls!.local[0]).origin
  browser = await chromium.launch({ channel: 'chrome' })
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await server?.close()
  rmSync(folder, { recursive: true, force: true })
})

/**
 * Runs a check in a browser window of its own.
 *
 * @param options - window size, colour scheme and so on
 * @param check - gets the empty page and the list of requests to other servers, which grows
 */
async function withPage(options: BrowserContextOptions, check: (page: Page, requests: string[]) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL: origin, ...options })
  const requests: string[] = []
  try {
    await context.route(
      (url) => url.origin !== origin,
      (route) => {
        const url = route.request().url()
        // The app itself asks GitHub for the newest release.
        if (url.includes('github')) return route.abort()
        requests.push(url)
        return route.fulfill({ contentType: 'text/javascript', body: STUB })
      },
    )
    await check(await context.newPage(), requests)
  } finally {
    await context.close()
  }
}

/** Finds the banner. */
const banner = (page: Page) => page.getByRole('region', { name: 'Analytics cookies' })
/** Reads the names of the cookies. */
const cookies = async (page: Page) => (await page.context().cookies()).map((cookie) => cookie.name).sort()

describe('the question about analytics', () => {
  it('comes before anything is loaded from Google, and "Decline" is remembered', async () => {
    await withPage({}, async (page, requests) => {
      await page.goto('/features', { waitUntil: 'networkidle' })
      await banner(page).getByRole('button', { name: 'Decline' }).click()
      expect(await banner(page).count()).toBe(0)
      await page.goto('/support.html', { waitUntil: 'networkidle' })
      expect(await banner(page).count()).toBe(0)
      expect(requests).toEqual([])
      expect(await cookies(page)).toEqual([])
    })
  }, 30_000)

  it('starts analytics after "Accept", also on the next page, until it is withdrawn', async () => {
    await withPage({}, async (page, requests) => {
      await page.goto('/features')
      await banner(page).getByRole('button', { name: 'Accept' }).click()
      await expect.poll(() => cookies(page)).toEqual(['_ga', '_ga_TEST123456'])
      expect(requests).toEqual([`https://www.googletagmanager.com/gtag/js?id=${ID}`])

      const other = await page.context().newPage()
      await other.goto('/support.html', { waitUntil: 'networkidle' })
      expect(await banner(other).count()).toBe(0)
      expect(requests).toHaveLength(2)

      await page.goto('/privacy.html', { waitUntil: 'networkidle' })
      const settings = page.getByRole('button', { name: 'Change your choice' })
      await settings.click()
      expect(await banner(page).evaluate((element) => element === document.activeElement)).toBe(true)
      await banner(page).getByRole('button', { name: 'Decline' }).click()
      expect(await settings.evaluate((element) => element === document.activeElement)).toBe(true)
      expect(await cookies(page)).toEqual([])
      /** Tells whether Google Analytics is turned off in a tab. */
      const disabled = (tab: Page) => tab.evaluate((key) => (window as unknown as Record<string, unknown>)[key], `ga-disable-${ID}`)
      expect(await disabled(page)).toBe(true)
      await expect.poll(() => disabled(other)).toBe(true)

      await page.reload({ waitUntil: 'networkidle' })
      expect(requests).toHaveLength(3)
    })
  }, 30_000)

  it.each([
    { viewport: { width: 640, height: 360 }, share: 0.25 },
    { viewport: { width: 320, height: 640 }, share: 0.25 },
  ])('leaves room on a phone, $viewport.width pixels wide, and never covers the open menu', async ({ viewport, share }) => {
    await withPage({ viewport }, async (page) => {
      await page.goto('/features', { waitUntil: 'networkidle' })
      expect((await banner(page).boundingBox())!.height).toBeLessThanOrEqual(viewport.height * share)

      await page.getByRole('button', { name: 'Open menu' }).click()
      expect(await page.locator('.consent').isVisible()).toBe(false)
      const links = page.getByRole('navigation', { name: 'Primary' }).getByRole('link')
      expect(await links.count()).toBeGreaterThan(3)
      // A trial click fails when something else is on top of the link.
      for (const link of await links.all()) await link.click({ trial: true, timeout: 2_000 })

      await links.last().click()
      await page.waitForURL('**/download')
      expect(await banner(page).isVisible()).toBe(true)
    })
  }, 30_000)

  it.each([
    { colorScheme: 'light', viewport: { width: 1280, height: 800 } },
    { colorScheme: 'dark', viewport: { width: 320, height: 640 } },
    { colorScheme: 'light', viewport: { width: 640, height: 360 } },
  ] as const)('is accessible with the $colorScheme theme, $viewport.width pixels wide', async (options) => {
    await withPage(options, async (page) => {
      for (const path of ['/features', '/privacy.html']) {
        await page.goto(path, { waitUntil: 'networkidle' })
        await page.evaluate(axe.source)
        const results = await page.evaluate(() =>
          (window as unknown as { axe: typeof axe }).axe.run(document, { rules: { 'target-size': { enabled: true } } }),
        )
        const problems = results.violations
          .flatMap((rule) => rule.nodes.map((node) => `${rule.id}: ${node.target.join(' ')}`))
          // axe knows a skip link only when no other link is before it; here the banner has one.
          .filter((problem) => problem !== 'region: .skip-link')
        expect(problems, path).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), path).toBe(false)
        const height = (await banner(page).boundingBox())!.height
        expect(await page.evaluate(() => parseFloat(document.body.style.paddingBottom)), path).toBeCloseTo(height, -1)
      }
    })
  }, 30_000)
})
