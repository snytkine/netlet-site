/**
 * Turns the built app in `dist` into static pages: an HTML file with the full text of every page, and
 * `404.html`. The releases are read from GitHub. Run it after `npm run build`:
 *
 *   npm run prerender
 *
 * Works without a token; `GITHUB_TOKEN` only raises GitHub's limit of requests. With
 * `GA_MEASUREMENT_ID` set, every page also gets Google Analytics.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import type * as ServerEntry from '../src/entry-server.tsx'
import type { ReleaseData } from '../src/lib/releaseData.ts'
import { addAnalytics, analyticsTag } from './analytics.ts'

const root = resolve(import.meta.dirname, '..')

/** Seconds to wait before each new attempt to reach GitHub. */
const WAITS = [2, 5, 15]

/** What tests replace. */
export interface PrerenderOptions {
  /** The `fetch` function to use. */
  fetch?: typeof fetch
  /** Waits the given number of milliseconds. */
  wait?: (milliseconds: number) => Promise<unknown>
  /** GitHub token. */
  token?: string
  /** Google Analytics measurement ID; empty for pages without analytics. */
  measurementId?: string
}

/**
 * Builds the app for Node and loads it. The build is deleted again.
 *
 * @returns the module `src/entry-server.tsx`
 */
async function loadSite(): Promise<typeof ServerEntry> {
  // Inside the project, so the build finds the packages it imports.
  const folder = mkdtempSync(join(root, '.prerender-'))
  try {
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      logLevel: 'warn',
      build: { ssr: 'src/entry-server.tsx', outDir: folder, copyPublicDir: false },
    })
    return (await import(pathToFileURL(join(folder, 'entry-server.js')).href)) as typeof ServerEntry
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/**
 * Asks GitHub for the releases, a few times when it does not answer.
 *
 * @param site - the loaded site
 * @param options - see {@link PrerenderOptions}
 * @returns the release data
 * @throws When no attempt worked. The deployment then stops and the live site stays as it is.
 */
async function loadReleases(site: typeof ServerEntry, options: PrerenderOptions): Promise<ReleaseData> {
  const { fetch: request = fetch, wait = sleep, token = process.env.GITHUB_TOKEN } = options
  const authorized: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers)
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return request(input, { ...init, headers, signal: AbortSignal.timeout(20_000) })
  }
  for (const seconds of [...WAITS, null]) {
    const data = await site.fetchReleaseData(authorized)
    if (data) return data
    if (seconds !== null) await wait(seconds * 1000)
  }
  throw new Error('Could not read the releases from GitHub.')
}

/**
 * Writes the static pages.
 *
 * @param folder - folder with the built app
 * @param options - see {@link PrerenderOptions}
 * @returns the number of pages, the release data they show, and the number of pages with analytics
 */
export async function prerender(
  folder: string,
  options: PrerenderOptions = {},
): Promise<{ count: number; data: ReleaseData; tracked: number }> {
  const measurementId = (options.measurementId ?? process.env.GA_MEASUREMENT_ID ?? '').trim()
  // Stops on a wrong ID before anything is written.
  if (measurementId) analyticsTag(measurementId)
  const html = readFileSync(join(folder, 'index.html'), 'utf8')
  if (!html.includes('<div id="root"></div>')) {
    throw new Error('index.html has its text already. Run "npm run build:static" to start afresh.')
  }
  const site = await loadSite()
  const data = await loadReleases(site, options)

  for (const page of site.PAGES) {
    const file = join(folder, site.pageFile(page.path))
    mkdirSync(dirname(file), { recursive: true })
    const markup = site.render(page.redirectsTo ?? page.path, page.showsReleases ? data : null)
    writeFileSync(file, site.pageHtml(html, page, markup, data))
  }
  writeFileSync(join(folder, '404.html'), site.notFoundHtml(html, site.render('/404', null)))
  // Last, so that it also reaches 404.html and the pages copied from public/.
  const tracked = measurementId ? addAnalytics(folder, measurementId) : 0
  return { count: site.PAGES.length, data, tracked }
}

if (import.meta.main) {
  const { count, data, tracked } = await prerender(join(root, 'dist'))
  process.stdout.write(`Wrote ${count} static pages and 404.html to dist, with version ${data.latest.version}.\n`)
  process.stdout.write(tracked ? `Added Google Analytics to ${tracked} pages.\n` : 'No GA_MEASUREMENT_ID: no Google Analytics.\n')
  if (!data.latest.assets.windows) {
    // GitHub shows such a line on the page of the workflow run.
    process.stdout.write(`::warning::Version ${data.latest.version} has no Windows installer.\n`)
  }
}
