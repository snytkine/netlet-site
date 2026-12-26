/** Checks that every published HTML file is valid HTML and follows good practice. */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { FileSystemConfigLoader, HtmlValidate } from 'html-validate'
import { describe, expect, inject, it } from 'vitest'
import { PAGES } from '../src/config/pages'

const folder = inject('siteFolder')
const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'))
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

  it.each(files)('of %s is valid', async (file) => {
    expect(problems(await validator.validateFile(join(folder, file)))).toEqual([])
  })

  it('that is broken is reported', async () => {
    const report = await validator.validateString('<!doctype html><html><body><p><div></p><img src="x"></body></html>')
    expect(problems(report).join('\n')).toMatch(/close-order[\s\S]*wcag\/h37/)
  })
})
