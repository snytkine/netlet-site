/**
 * Every page of the site, with what search engines and link previews are told about it.
 *
 * The build writes a static HTML file for each page listed here (`build/prerender.ts`). A page that
 * is missing from this list is only reachable through the 404 page, which search engines ignore.
 * Use cases and manual sections are added from `src/data/content.ts`.
 */
import { MANUAL, USE_CASES } from '../data/content'
import { SITE_NAME } from './site'

/** Address the site is served from. */
export const SITE_ORIGIN = 'https://netlet.app'

/** Title of the page for unknown addresses. */
export const NOT_FOUND_TITLE = `Page not found · ${SITE_NAME} chat`

/** One page of the site. */
export interface SitePage {
  /** Router path of the page. */
  readonly path: string
  /** The document title; the same as the page sets with `useDocumentTitle`. */
  readonly title: string
  /** One or two sentences for search results; different on every page. */
  readonly description: string
  /** Files with the page's text: their last commit dates it in the sitemap. */
  readonly sources: readonly string[]
  /** Set on an address that redirects: the page that is shown instead. */
  readonly redirectsTo?: string
  /** The page shows release data, so a new release changes it. */
  readonly showsReleases?: boolean
  /** The page has no content yet, so the sitemap leaves it out. */
  readonly comingSoon?: boolean
}

/** File with the texts of most pages. */
const CONTENT = 'src/data/content.ts'

/**
 * Makes the document title of a page.
 *
 * @param title - title of the page without the site name
 * @returns the full title
 */
const titled = (title: string): string => `${title} · ${SITE_NAME} chat`

const useCasePages: readonly SitePage[] = USE_CASES.map((useCase) => ({
  path: `/use-cases/${useCase.slug}`,
  title: titled(`Use cases – ${useCase.title}`),
  description: `NetLet chat ${useCase.title.toLowerCase()}: ${useCase.summary}`,
  sources: [CONTENT, 'src/pages/UseCases.tsx'],
}))

const manualPages: readonly SitePage[] = MANUAL.map((section) => ({
  path: `/manual/${section.slug}`,
  title: titled(`User manual – ${section.title}`),
  description: `NetLet user manual, ${section.title.toLowerCase()}. ${section.intro}`,
  sources: [CONTENT, 'src/pages/Manual.tsx'],
}))

/** All pages, in navigation order. */
export const PAGES: readonly SitePage[] = [
  {
    path: '/',
    title: `${SITE_NAME} chat – local network messaging`,
    description:
      'NetLet chat is a local network messaging app for Mac and Windows. Your messages never leave your network — no servers, no Internet required.',
    sources: [CONTENT, 'src/pages/Home.tsx'],
    showsReleases: true,
  },
  {
    path: '/features',
    title: titled('Features'),
    description:
      'What NetLet chat does: text messaging for everyone on the same Wi-Fi or LAN, without accounts, servers or an Internet connection.',
    sources: [CONTENT, 'src/pages/Features.tsx'],
  },
  { ...useCasePages[0], path: '/use-cases', redirectsTo: useCasePages[0].path },
  ...useCasePages,
  { ...manualPages[0], path: '/manual', redirectsTo: manualPages[0].path },
  ...manualPages,
  {
    path: '/faqs',
    title: titled('FAQs'),
    description: 'Frequently asked questions about NetLet chat, the local network messaging app.',
    sources: ['src/pages/Faqs.tsx'],
    comingSoon: true,
  },
  {
    path: '/download',
    title: titled('Download'),
    description:
      'Get NetLet Chat for macOS from the Mac App Store, or download the installer for Windows. Free, and no account needed.',
    sources: ['src/pages/Download.tsx', 'src/config/site.ts'],
    showsReleases: true,
  },
  {
    path: '/release-notes',
    title: titled('Release notes'),
    description: 'What changed in each version of NetLet chat: new features and bug fixes.',
    // Dated by the newest release alone.
    sources: [],
    showsReleases: true,
  },
]

/** Pages that are finished HTML files in `public/`, which the build only copies. */
const STANDALONE_PAGES = [
  { path: '/support.html', sources: ['public/support.html'] },
  { path: '/privacy.html', sources: ['public/privacy.html'] },
]

/** The pages search engines are told about. */
export const SITEMAP_PAGES: readonly Pick<SitePage, 'path' | 'sources' | 'showsReleases'>[] = [
  ...PAGES.filter((page) => !page.redirectsTo && !page.comingSoon),
  ...STANDALONE_PAGES,
]

/**
 * Looks up a page.
 *
 * @param pathname - path of the address; a slash at the end is ignored, as the router does
 * @returns the page, or `undefined` for an unknown address
 */
export function findPage(pathname: string): SitePage | undefined {
  const path = pathname.replace(/(.)\/+$/, '$1')
  return PAGES.find((page) => page.path === path)
}

/**
 * Gives the full address of a page that search engines should use.
 *
 * @param page - the page
 * @returns the address, that of the target for a page that redirects
 */
export function canonicalUrl(page: Pick<SitePage, 'path' | 'redirectsTo'>): string {
  return `${SITE_ORIGIN}${page.redirectsTo ?? page.path}`
}
