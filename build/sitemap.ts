/**
 * Writes `sitemap.xml` and `robots.txt` for search engines into `dist`. Run it after
 * `npm run prerender`, whose pages tell when the newest version was released:
 *
 *   npm run sitemap
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { runnerImport } from 'vite'
import type * as Pages from '../src/config/pages.ts'
import type * as StaticHtml from '../src/lib/staticHtml.ts'

const root = resolve(import.meta.dirname, '..')

/** Runs git in the project and returns what it prints. */
export type Git = (...args: string[]) => string

/** {@link Git} of this project. */
const runGit: Git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()

/**
 * Loads a module of the site, which Node cannot import by itself.
 *
 * @param file - path of the module inside the project
 * @returns the module
 */
async function load<T>(file: string): Promise<T> {
  const { module } = await runnerImport<T>(join(root, file), { root, configFile: false, logLevel: 'warn' })
  return module
}

/**
 * Finds out when the text of a page was last committed. In a shallow clone every file seems to have
 * changed in the last commit, so no date is given there.
 *
 * @param sources - files with the page's text
 * @param git - runs git
 * @returns the date, or `undefined` when unknown
 */
export function lastCommit(sources: readonly string[], git: Git = runGit): string | undefined {
  if (sources.length === 0) return undefined
  try {
    if (git('rev-parse', '--is-shallow-repository') !== 'false') return undefined
    return git('log', '-1', '--format=%cI', '--', ...sources) || undefined
  } catch {
    return undefined
  }
}

/**
 * Finds out when the newest version was released, from the static release notes page.
 *
 * @param folder - folder with the static pages
 * @returns the date, or `undefined` when unknown
 */
export function lastRelease(folder: string): string | undefined {
  const file = join(folder, 'release-notes.html')
  if (!existsSync(file)) return undefined
  return /"publishedAt":"([^"]+)"/.exec(readFileSync(file, 'utf8'))?.[1]
}

/**
 * Picks the later of two dates.
 *
 * @param a - ISO 8601 date, if known
 * @param b - ISO 8601 date, if known
 * @returns the later date, or the one that is known
 */
export function later(a: string | undefined, b: string | undefined): string | undefined {
  if (!a || !b) return a ?? b
  return Date.parse(a) > Date.parse(b) ? a : b
}

/**
 * Writes both files.
 *
 * @param folder - folder with the static pages
 * @returns the number of addresses in the sitemap
 */
export async function writeSearchFiles(folder: string): Promise<number> {
  const { SITEMAP_PAGES } = await load<typeof Pages>('src/config/pages.ts')
  const { robotsTxt, sitemapXml } = await load<typeof StaticHtml>('src/lib/staticHtml.ts')
  const release = lastRelease(folder)
  const xml = sitemapXml(SITEMAP_PAGES, (page) =>
    later(lastCommit(page.sources), page.showsReleases ? release : undefined),
  )
  writeFileSync(join(folder, 'sitemap.xml'), xml)
  writeFileSync(join(folder, 'robots.txt'), robotsTxt())
  return SITEMAP_PAGES.length
}

if (import.meta.main) {
  const count = await writeSearchFiles(join(root, 'dist'))
  process.stdout.write(`Wrote sitemap.xml with ${count} pages, and robots.txt, to dist.\n`)
}
