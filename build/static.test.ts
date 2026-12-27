/** Runs the real build of the site, as the deploy workflow does, and checks its files. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { canonicalUrl, PAGES, SITEMAP_PAGES } from '../src/config/pages'
import { APP_STORE_URL } from '../src/config/site'
import { readReleaseData } from '../src/lib/releaseData'
import { pageFile, pageHtml } from '../src/lib/staticHtml'
import { sampleGitHub, sampleReleaseData } from '../src/test/releases'
import { analyticsTag } from './analytics'
import { prerender } from './prerender'
import { lastCommit, lastRelease, later, writeSearchFiles } from './sitemap'

const root = resolve(import.meta.dirname, '..')
const MEASUREMENT_ID = 'G-TEST123456'

describe('the static site', () => {
  let folder = ''
  const read = (file: string) => readFileSync(join(folder, file), 'utf8')
  const open = (file: string) => new DOMParser().parseFromString(read(file), 'text/html')

  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'netlet-site-'))
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      logLevel: 'silent',
      build: { outDir: folder, emptyOutDir: true },
    })
  }, 90_000)

  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('stops when GitHub does not answer, before it writes anything', async () => {
    const wait = vi.fn(() => Promise.resolve())
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(new Response('', { status: 403 })))
    await expect(prerender(folder, { fetch, wait, token: '' })).rejects.toThrow('Could not read the releases')
    expect(wait).toHaveBeenCalledTimes(3)
    expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).has('Authorization')).toBe(false)
    expect(existsSync(join(folder, 'features.html'))).toBe(false)
  }, 30_000)

  it('stops on a wrong measurement ID, before it writes anything', async () => {
    await expect(prerender(folder, { fetch: sampleGitHub, measurementId: 'UA-1' })).rejects.toThrow('GA_MEASUREMENT_ID')
    expect(existsSync(join(folder, 'features.html'))).toBe(false)
  })

  it('writes a file for every page with its text, title, description and address', async () => {
    const fetch = vi.fn(sampleGitHub)
    const { count, tracked } = await prerender(folder, { fetch, token: 'secret', measurementId: ` ${MEASUREMENT_ID}\n` })
    await writeSearchFiles(folder)
    expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer secret')
    expect(count).toBe(PAGES.length)
    // Also 404.html, support.html and privacy.html.
    expect(tracked).toBe(PAGES.length + 3)
    for (const page of PAGES) {
      const html = open(pageFile(page.path))
      expect(html.title, page.path).toBe(page.title)
      const descriptions = [...html.querySelectorAll('meta[name="description"]')]
      expect(descriptions.map((meta) => meta.getAttribute('content')), page.path).toEqual([page.description])
      expect(html.querySelector('link[rel="canonical"]')?.getAttribute('href'), page.path).toBe(canonicalUrl(page))
      expect(html.querySelectorAll('h1'), page.path).toHaveLength(1)
      expect(html.getElementById('root')?.dataset.page, page.path).toBe(page.redirectsTo ?? page.path)
      expect(readReleaseData(html), page.path).toEqual(page.showsReleases ? sampleReleaseData : null)
    }
  }, 30_000)

  it('has Google Analytics once in the head of every page, but not in the file for Google', () => {
    const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'))
    expect(files).toHaveLength(PAGES.length + 4)
    for (const file of files) {
      const parts = read(file).split(analyticsTag(MEASUREMENT_ID))
      if (file.startsWith('google')) {
        expect(parts, file).toHaveLength(1)
      } else {
        expect(parts, file).toHaveLength(2)
        expect(parts[1].startsWith('</head>'), file).toBe(true)
      }
    }
  })

  it('links only to pages and files that exist', () => {
    const paths = new Set(PAGES.map((page) => page.path))
    for (const page of [...PAGES.map((p) => pageFile(p.path)), 'support.html', 'privacy.html', '404.html']) {
      const html = open(page)
      for (const element of html.querySelectorAll('a[href^="/"], script[src^="/"], img[src], link[href^="/"]')) {
        const target = element.getAttribute('src') ?? element.getAttribute('href') ?? ''
        expect(paths.has(target) || existsSync(join(folder, target)), `${page} links to ${target}`).toBe(true)
      }
    }
  })

  it('has the App Store link, and no release text that is read as HTML', () => {
    expect(open('download.html').querySelector('.download-card a')?.getAttribute('href')).toBe(APP_STORE_URL)
    const notes = open('release-notes.html')
    expect(notes.querySelector('img[onerror]')).toBeNull()
    expect(notes.querySelector('main')?.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('has a 404 page without an address of its own', () => {
    const page = open('404.html')
    expect(page.querySelector('h1')?.textContent).toBe('404 – Page not found')
    expect(page.querySelector('link[rel="canonical"]')).toBeNull()
    expect(page.getElementById('root')?.dataset.page).toBe('404')
  })

  it('has a sitemap of the finished pages, and a robots.txt that points to it', () => {
    const xml = read('sitemap.xml')
    const addresses = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1])
    expect(addresses).toEqual(SITEMAP_PAGES.map((page) => canonicalUrl(page)))
    expect(xml).toContain('<loc>https://netlet.app/release-notes</loc>\n    <lastmod>2030-02-03T10:00:00Z</lastmod>')
    expect(read('robots.txt')).toContain('Sitemap: https://netlet.app/sitemap.xml')
  })

  it('refuses to run twice, and leaves nothing behind', async () => {
    await expect(prerender(folder, { fetch: sampleGitHub })).rejects.toThrow('build:static')
    expect(readdirSync(root).filter((name) => name.startsWith('.prerender-'))).toEqual([])
  })
})

describe('page sources', () => {
  it('are files that exist', () => {
    for (const file of SITEMAP_PAGES.flatMap((page) => page.sources)) {
      expect(existsSync(join(root, file)), file).toBe(true)
    }
  })
})

describe('pageHtml', () => {
  it('escapes text, and stops when index.html is not as expected', () => {
    const page = { path: '/x', title: 'a & b', description: 'a "b" <c> $& d', sources: [] }
    const html = '<title>x</title><meta name="description" content="y"><div id="root"></div>'
    const result = pageHtml(html, page, '<p>$&</p>', sampleReleaseData)
    expect(result).toContain('<title>a &amp; b</title>')
    expect(result).toContain('content="a &quot;b&quot; &lt;c&gt; $&amp; d"')
    expect(result).toContain('<p>$&</p></div>')
    expect(() => pageHtml('<html></html>', page, '', sampleReleaseData)).toThrow('index.html has nothing')
  })
})

describe('dates of the sitemap', () => {
  it('come from git, when it knows them', () => {
    const git = (command: string) => (command === 'log' ? '2026-01-02T03:04:05Z' : 'false')
    expect(lastCommit(['a'], git)).toBe('2026-01-02T03:04:05Z')
    expect(lastCommit([], git)).toBeUndefined()
    expect(lastCommit(['a'], () => 'true')).toBeUndefined()
    expect(lastCommit(['a'], (command) => (command === 'log' ? '' : 'false'))).toBeUndefined()
    expect(
      lastCommit(['a'], () => {
        throw new Error('no git')
      }),
    ).toBeUndefined()
  })

  it('use the later of a commit and a release', () => {
    expect(later('2026-01-02T00:00:00Z', '2026-01-01T00:00:00Z')).toBe('2026-01-02T00:00:00Z')
    expect(later('2026-01-02T00:00:00Z', '2026-01-03T00:00:00Z')).toBe('2026-01-03T00:00:00Z')
    expect(later(undefined, '2026-01-03T00:00:00Z')).toBe('2026-01-03T00:00:00Z')
    expect(later('2026-01-02T00:00:00Z', undefined)).toBe('2026-01-02T00:00:00Z')
    expect(lastRelease(join(tmpdir(), 'no-such-netlet-folder'))).toBeUndefined()
  })
})
