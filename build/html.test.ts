/** Checks that every published HTML file is valid HTML and follows good practice. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { FileSystemConfigLoader, HtmlValidate } from 'html-validate'
import { describe, expect, inject, it } from 'vitest'
import { PAGES } from '../src/config/pages'
import { analyticsTag } from './analytics'

const folder = inject('siteFolder')
/** Proves to Google Search Console who owns the site. One line of text in Google's own format, not a page. */
const GOOGLE_FILE = 'google2d498fac98535128.html'
const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.html') && file !== GOOGLE_FILE,
)
/** The rules are in `.htmlvalidate.json`. The pages are outside the project, so it is loaded by name. */
const validator = new HtmlValidate(
  new FileSystemConfigLoader({ extends: [join(import.meta.dirname, '../.htmlvalidate.json')] }),
)

/**
 * Lists the problems in a report.
 *
 * @param report - result of html-validate
 * @returns one line for each problem
 */
function problems(report: Awaited<ReturnType<typeof validator.validateString>>): string[] {
  return report.results.flatMap((result) =>
    result.messages.map((message) => `${message.ruleId} at ${message.line}:${message.column}: ${message.message}`),
  )
}

describe('HTML', () => {
  it('is checked for every page', () => {
    // The pages of the app, 404.html, and support.html and privacy.html from public/.
    expect(files).toHaveLength(PAGES.length + 3)
  })

  it('is not made of the file for Google, which is published unchanged', () => {
    expect(readFileSync(join(folder, GOOGLE_FILE), 'utf8').trim()).toBe(`google-site-verification: ${GOOGLE_FILE}`)
  })

  it.each(files)('of %s is valid', async (file) => {
    expect(problems(await validator.validateFile(join(folder, file)))).toEqual([])
  })

  it('with Google Analytics is valid', async () => {
    const html = readFileSync(join(folder, 'index.html'), 'utf8')
    expect(html).not.toContain('analytics-consent')
    const tagged = html.replace('</head>', () => `${analyticsTag('G-TEST123456')}</head>`)
    expect(problems(await validator.validateString(tagged))).toEqual([])
  })

  it('that is broken is reported', async () => {
    const report = await validator.validateString('<!doctype html><html><body><p><div></p><img src="x"></body></html>')
    expect(problems(report).join('\n')).toMatch(/close-order[\s\S]*wcag\/h37/)
  })
})
