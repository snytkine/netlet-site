/**
 * Adds Google Analytics to the finished HTML files. `build/prerender.ts` calls it when the
 * environment variable `GA_MEASUREMENT_ID` is set, which only the deploy workflow does.
 */
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The script that asks for consent and then loads Google Analytics; also its name on the site. */
const CONSENT_SCRIPT = 'analytics-consent.js'

/**
 * Makes the script element that asks for consent and then loads Google Analytics.
 *
 * @param measurementId - ID of the Google Analytics 4 web stream, such as `G-ABC123DEF4`
 * @returns the script element
 * @throws When the ID is not a Google Analytics 4 measurement ID.
 */
export function analyticsTag(measurementId: string): string {
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) {
    throw new Error(`GA_MEASUREMENT_ID must look like G-ABC123DEF4, but is "${measurementId}".`)
  }
  return `<script defer src="/${CONSENT_SCRIPT}" data-measurement-id="${measurementId}"></script>`
}

/**
 * Publishes the consent script and puts it into the `<head>` of every HTML page of a folder. A file without a
 * `<head>`, which is the one that proves to Google who owns the site, stays unchanged.
 *
 * @param folder - folder with the finished site
 * @param measurementId - ID of the Google Analytics 4 web stream
 * @returns the number of changed pages
 */
export function addAnalytics(folder: string, measurementId: string): number {
  const tag = analyticsTag(measurementId)
  copyFileSync(join(import.meta.dirname, CONSENT_SCRIPT), join(folder, CONSENT_SCRIPT))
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
