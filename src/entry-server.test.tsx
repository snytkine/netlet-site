import { act } from '@testing-library/react'
import { StrictMode } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { APP_STORE_URL } from './config/site'
import { canonicalUrl, findPage, SITEMAP_PAGES } from './config/pages'
import { PAGES, render } from './entry-server'
import { ReleaseDataContext, type ReleaseData } from './lib/releaseData'
import { sampleReleaseData } from './test/releases'

let root: Root | undefined

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
  document.head.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Opens the static HTML of a page like a browser, and collects what React had to repair. */
async function open(path: string, data: ReleaseData | null) {
  const box = document.createElement('div')
  box.innerHTML = render(path, data)
  document.body.append(box)
  const heading = box.querySelector('h1')
  const problems: unknown[] = []
  await act(async () => {
    root = hydrateRoot(
      box,
      <StrictMode>
        <ReleaseDataContext value={data}>
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </ReleaseDataContext>
      </StrictMode>,
      { onRecoverableError: (error) => problems.push(error) },
    )
    await Promise.resolve()
  })
  return { box, heading, problems }
}

const ownPages = PAGES.filter((page) => !page.redirectsTo)

describe('static HTML', () => {
  it.each(ownPages)('has the content of $path, which React takes over unchanged', async (page) => {
    const data = page.showsReleases ? sampleReleaseData : null
    const html = render(page.path, data)
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(html).not.toContain('404')
    expect(html).not.toContain('Loading')

    const { box, heading, problems } = await open(page.path, data)
    expect(problems).toEqual([])
    expect(box.querySelector('h1')).toBe(heading)
    // The list of pages and the pages themselves agree on the title.
    expect(document.title).toBe(page.title)
  })

  it('has the App Store link, the Windows installer and the release notes', () => {
    const download = render('/download', sampleReleaseData)
    expect(download).toContain(`href="${APP_STORE_URL}"`)
    expect(download).toContain(`href="${sampleReleaseData.latest.assets.windows?.url}"`)
    expect(download).not.toContain('.dmg')
    expect(render('/release-notes', sampleReleaseData)).toContain('a sample feature')
  })

  it('is taken over by a visitor with the dark theme', async () => {
    document.documentElement.dataset.theme = 'dark'
    const { box, problems } = await open('/features', null)
    expect(problems).toEqual([])
    expect(box.querySelector('[role="switch"]')).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('moves the platform of the visitor up after React has taken over', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    const { box, problems } = await open('/download', sampleReleaseData)
    expect(problems).toEqual([])
    expect(box.querySelector('.download-card a')).toHaveTextContent('Download for Windows')
  })

  it('shows the current year on a page that was built last year', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(__BUILD_YEAR__ + 1, 5, 1))
    const { box, problems } = await open('/features', null)
    expect(problems).toEqual([])
    expect(box.querySelector('footer')).toHaveTextContent(`© ${__BUILD_YEAR__ + 1}`)
  })
})

describe('page list', () => {
  it('has a different, short description for every page', () => {
    expect(new Set(ownPages.map((page) => page.description)).size).toBe(ownPages.length)
    for (const page of ownPages) expect(page.description.length, page.path).toBeLessThanOrEqual(170)
  })

  it('finds pages like the router and gives redirects the address of their target', () => {
    expect(findPage('/features/')?.path).toBe('/features')
    expect(findPage('/nope')).toBeUndefined()
    expect(canonicalUrl(findPage('/manual')!)).toBe('https://netlet.app/manual/hosting-chats')
  })

  it('leaves redirects and empty pages out of the sitemap', () => {
    const paths = SITEMAP_PAGES.map((page) => page.path)
    expect(paths).toContain('/privacy.html')
    for (const path of ['/manual', '/use-cases', '/faqs']) expect(paths).not.toContain(path)
  })
})

describe('page metadata', () => {
  it('follows the page, and an unknown address has no canonical link', async () => {
    document.head.innerHTML = '<meta name="description" content="old">'
    await open('/download', sampleReleaseData)
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://netlet.app/download')
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      findPage('/download')?.description,
    )
    act(() => root?.unmount())
    await open('/does-not-exist', null)
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull()
  })
})
