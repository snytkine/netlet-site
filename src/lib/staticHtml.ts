/**
 * Pure functions that turn the built `index.html` and a rendered page into the static files of the
 * site, and that make the files for search engines. `build/prerender.ts` and `build/sitemap.ts`
 * write them.
 */
import { canonicalUrl, NOT_FOUND_TITLE, SITE_ORIGIN, type SitePage } from '../config/pages'
import { SITE_NAME } from '../config/site'
import { RELEASE_DATA_ID, serializeReleaseData, type ReleaseData } from './releaseData'

/**
 * Escapes text for HTML and XML, in elements and attribute values.
 *
 * @param text - plain text
 * @returns the escaped text
 */
function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Replaces something `index.html` must contain. When it does not, the build fails instead of
 * publishing pages without it.
 *
 * @param html - the document
 * @param pattern - what to replace
 * @param replacement - the new text, used as it is
 * @returns the changed document
 */
function replaceOnce(html: string, pattern: RegExp, replacement: string): string {
  if (!pattern.test(html)) throw new Error(`index.html has nothing that matches ${String(pattern)}`)
  // A function, so `$` in the page's text is not taken as a pattern.
  return html.replace(pattern, () => replacement)
}

/**
 * Makes the tags that describe a page to search engines and link previews.
 *
 * @param page - the page
 * @returns the tags
 */
function headTags(page: SitePage): string {
  const title = escapeXml(page.title)
  const description = escapeXml(page.description)
  const url = escapeXml(canonicalUrl(page))
  return [
    `<link rel="canonical" href="${url}">`,
    `<meta name="description" content="${description}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${escapeXml(SITE_NAME)} chat">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
  ].join('')
}

/**
 * Puts the title and the rendered page into `index.html`.
 *
 * @param html - the built `index.html`
 * @param title - the document title
 * @param id - the address the HTML is for; the browser compares it with its own (`src/main.tsx`)
 * @param markup - the rendered page
 * @param data - release data the page was rendered with, if it shows any
 * @returns the document
 */
function withContent(html: string, title: string, id: string, markup: string, data?: ReleaseData): string {
  const json = data ? `<script type="application/json" id="${RELEASE_DATA_ID}">${serializeReleaseData(data)}</script>` : ''
  return replaceOnce(
    replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeXml(title)}</title>`),
    /<div id="root"><\/div>/,
    `<div id="root" data-page="${escapeXml(id)}">${markup}</div>${json}`,
  )
}

/**
 * Makes the static HTML of a page.
 *
 * @param html - the built `index.html`
 * @param page - the page
 * @param markup - the rendered page
 * @param data - the release data it was rendered with
 * @returns the document
 */
export function pageHtml(html: string, page: SitePage, markup: string, data: ReleaseData): string {
  // The HTML of a redirecting address is that of its target, so there the browser starts afresh.
  const id = page.redirectsTo ?? page.path
  return replaceOnce(
    withContent(html, page.title, id, markup, page.showsReleases ? data : undefined),
    /<meta name="description" content="[^"]*"\s*\/?>/,
    headTags(page),
  )
}

/**
 * Makes the page for unknown addresses. It stands in for any address, so it names none.
 *
 * @param html - the built `index.html`
 * @param markup - the rendered page
 * @returns the document
 */
export function notFoundHtml(html: string, markup: string): string {
  return withContent(html, NOT_FOUND_TITLE, '404', markup)
}

/**
 * Names the file GitHub Pages serves for a path: `/manual/chat-settings` is `manual/chat-settings.html`.
 *
 * @param path - router path
 * @returns path of the file inside `dist`
 */
export function pageFile(path: string): string {
  return path === '/' ? 'index.html' : `${path.slice(1)}.html`
}

/**
 * Makes `sitemap.xml`: the address of every page and, when known, its last change.
 *
 * @param pages - the pages to list
 * @param lastModified - gives the date of a page, or `undefined` when unknown
 * @returns the XML document
 */
export function sitemapXml<Page extends Pick<SitePage, 'path'>>(
  pages: readonly Page[],
  lastModified: (page: Page) => string | undefined,
): string {
  const entries = pages.map((page) => {
    const date = lastModified(page)
    const lastmod = date ? `\n    <lastmod>${escapeXml(date)}</lastmod>` : ''
    return `  <url>\n    <loc>${escapeXml(canonicalUrl(page))}</loc>${lastmod}\n  </url>\n`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('')}</urlset>
`
}

/**
 * Makes `robots.txt`: everything may be indexed, and where the sitemap is.
 *
 * @returns the text of the file
 */
export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`
}
