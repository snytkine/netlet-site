/**
 * Adds Google Analytics to the finished HTML files. `build/prerender.ts` calls it when the
 * environment variable `GA_MEASUREMENT_ID` is set, which only the deploy workflow does.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Makes the Google tag (gtag.js) for a measurement ID.
 *
 * @param measurementId - ID of the Google Analytics 4 web stream, such as `G-ABC123DEF4`
 * @returns the script elements
 * @throws When the ID is not a Google Analytics 4 measurement ID.
 */
export function analyticsTag(measurementId: string): string {
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) {
    throw new Error(`GA_MEASUREMENT_ID must look like G-ABC123DEF4, but is "${measurementId}".`)
  }
  return (
    `<script async src="https://www.googletagmanager.com/gtag/js?id=${measurementId}"></script>` +
    '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}' +
    `gtag('js',new Date());gtag('config','${measurementId}')</script>`
  )
}

/**
 * Puts the Google tag at the end of `<head>` in every HTML page of a folder. A file without a
 * `<head>`, which is the one that proves to Google who owns the site, stays unchanged.
 *
 * @param folder - folder with the finished site
 * @param measurementId - ID of the Google Analytics 4 web stream
 * @returns the number of changed pages
 */
export function addAnalytics(folder: string, measurementId: string): number {
  const tag = analyticsTag(measurementId)
  let count = 0
  for (const name of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.html')) continue
    const file = join(folder, name)
    const html = readFileSync(file, 'utf8')
    if (!html.includes('</head>')) continue
    writeFileSync(file, html.replace('</head>', () => `${tag}</head>`))
    count += 1
  }
  return count
}
