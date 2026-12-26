/**
 * Checks every published page against WCAG 2.2 A and AA with axe, in a real Chrome: colour contrast,
 * target sizes and layout cannot be checked in jsdom. Chrome must be installed; the runners of GitHub
 * have it. Automatic checks find only part of all problems, so keyboard and focus have tests of their own.
 */
import axe from 'axe-core'
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core'
import { preview, type PreviewServer } from 'vite'
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest'
import { PAGES } from '../src/config/pages'

/** Addresses to check; an unknown one shows the 404 page. */
const PATHS = [...PAGES.filter((page) => !page.redirectsTo).map((page) => page.path), '/support.html', '/privacy.html', '/404.html']

const DESKTOP = { width: 1280, height: 800 }
/** 320 pixels is the width at which WCAG 1.4.10 wants no horizontal scrolling. */
const PHONE = { width: 320, height: 640 }

let server: PreviewServer
let browser: Browser
let origin = ''

beforeAll(async () => {
  server = await preview({
    configFile: false,
    logLevel: 'silent',
    build: { outDir: inject('siteFolder') },
    preview: { host: '127.0.0.1', port: 4310 },
  })
  origin = new URL(server.resolvedUrls!.local[0]).origin
  browser = await chromium.launch({ channel: 'chrome' })
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await server?.close()
})

/**
 * Runs a check in a browser window of its own, which has no access to other servers.
 *
 * @param options - window size, colour scheme and so on; motion is reduced unless set otherwise
 * @param check - gets the empty page
 */
async function withPage(options: BrowserContextOptions, check: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL: origin, ...options })
  try {
    await context.route((url) => url.origin !== origin, (route) => route.abort())
    await check(await context.newPage())
  } finally {
    await context.close()
  }
}

/**
 * Opens a page and waits until React has taken it over.
 *
 * @param page - the browser page
 * @param path - address inside the site
 */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await page.waitForFunction(() => {
    const root = document.getElementById('root')
    return !root || Object.keys(root).some((key) => key.startsWith('__reactContainer'))
  })
  if (path === '/') await page.waitForSelector('.hero-scene canvas, .hero-scene svg')
}

/**
 * Runs axe with the rules for WCAG 2.2 A and AA and for good practice.
 *
 * @param page - the browser page
 * @returns one line for each element with a problem
 */
async function violations(page: Page): Promise<string[]> {
  await page.evaluate(axe.source)
  const results = await page.evaluate(() =>
    // The rule for target sizes (WCAG 2.5.8) is off by default.
    (window as unknown as { axe: typeof axe }).axe.run(document, { rules: { 'target-size': { enabled: true } } }),
  )
  return results.violations.flatMap((rule) => rule.nodes.map((node) => `${rule.id}: ${node.target.join(' ')} ${node.failureSummary}`))
}

describe('accessibility', () => {
  describe.each([
    { colorScheme: 'light', viewport: DESKTOP },
    { colorScheme: 'dark', viewport: DESKTOP },
    { colorScheme: 'light', viewport: PHONE },
    { colorScheme: 'dark', viewport: PHONE },
  ] as const)('with the $colorScheme theme, $viewport.width pixels wide', (options) => {
    it.concurrent('has no problems on any page, and no horizontal scrolling', { timeout: 60_000 }, async () => {
      const found: Record<string, string[]> = {}
      await withPage(options, async (page) => {
        for (const path of PATHS) {
          await open(page, path)
          const problems = await violations(page)
          if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) {
            problems.push('scrolls horizontally')
          }
          if (problems.length) found[path] = problems
        }
      })
      expect(found).toEqual({})
    })

    if (options.viewport === PHONE) {
      it.concurrent('has no problems in the open menu', { timeout: 30_000 }, async () => {
        await withPage(options, async (page) => {
          await open(page, '/features')
          await page.getByRole('button', { name: 'Open menu' }).click()
          expect(await page.getByRole('navigation', { name: 'Primary' }).isVisible()).toBe(true)
          expect(await violations(page)).toEqual([])
        })
      })
    }

    it.concurrent('has a focus ring and a theme switch that stand out 3:1', { timeout: 30_000 }, async () => {
      await withPage(options, async (page) => {
        await open(page, '/features')
        const colors = await page.evaluate(() => {
          const control = document.querySelector<HTMLElement>('.switch')!
          control.focus()
          return {
            page: getComputedStyle(document.body).backgroundColor,
            ring: getComputedStyle(control).outlineColor,
            track: getComputedStyle(control).backgroundColor,
            knob: getComputedStyle(control.firstElementChild!).backgroundColor,
          }
        })
        expect(contrast(colors.ring, colors.page)).toBeGreaterThanOrEqual(3)
        expect(contrast(colors.track, colors.page)).toBeGreaterThanOrEqual(3)
        expect(contrast(colors.knob, colors.track)).toBeGreaterThanOrEqual(3)
      })
    })
  })

  it.concurrent('has no problems while the 3D animation can be paused', { timeout: 30_000 }, async () => {
    await withPage({ viewport: DESKTOP, reducedMotion: 'no-preference' }, async (page) => {
      await open(page, '/')
      await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState === 'finished'))
      expect(await violations(page)).toEqual([])
    })
  })

  it.concurrent('lets the keyboard skip the menu, and moves the focus to a new page', { timeout: 30_000 }, async () => {
    await withPage({ viewport: DESKTOP }, async (page) => {
      /** Tells which element has the focus. */
      const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent)
      await open(page, '/')
      await page.keyboard.press('Tab')
      expect(await focused()).toBe('Skip to content')
      await page.keyboard.press('Enter')
      expect(await focused()).toBe('main')
      await page.keyboard.press('Tab')
      expect(await focused()).toBe('Download NetLet')
      await page.keyboard.press('Enter')
      await page.getByRole('heading', { level: 1, name: 'Download NetLet' }).waitFor()
      expect(await focused()).toBe('main')
    })
  })

  it.concurrent('reports a page that has problems', { timeout: 30_000 }, async () => {
    await withPage({}, async (page) => {
      await page.setContent('<html lang="en"><title>x</title><main><h1>Title</h1><img src="x"><p style="color:#bbb">Pale text</p></main>')
      const found = (await violations(page)).join('\n')
      expect(found).toContain('image-alt')
      expect(found).toContain('color-contrast')
    })
  })
})

/**
 * Calculates the contrast of two colours as WCAG defines it.
 *
 * @param colors - two opaque colours in the form `rgb(1, 2, 3)`
 * @returns the ratio, from 1 to 21
 */
function contrast(...colors: [string, string]): number {
  const [dark, light] = colors
    .map((color) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.map((part) => {
        const value = Number(part) / 255
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    })
    .sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}
