/**
 * Vitest global setup: builds the whole site once, with sample releases instead of GitHub, for the
 * tests that check the finished pages (`html.test.ts` and `a11y.test.ts`).
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'
import type { TestProject } from 'vitest/node'
import { sampleGitHub } from '../src/test/releases.ts'
import { prerender } from './prerender.ts'

declare module 'vitest' {
  export interface ProvidedContext {
    /** Folder with the built site. */
    siteFolder: string
  }
}

/**
 * Builds the site into a temporary folder and tells the tests where it is.
 *
 * @param project - the Vitest project
 * @returns a function that deletes the folder after the last test
 */
export default async function setup(project: TestProject): Promise<() => void> {
  const root = resolve(import.meta.dirname, '..')
  const folder = mkdtempSync(join(tmpdir(), 'netlet-pages-'))
  await build({
    root,
    configFile: join(root, 'vite.config.ts'),
    logLevel: 'silent',
    build: { outDir: folder, emptyOutDir: true },
  })
  await prerender(folder, { fetch: sampleGitHub, token: '', measurementId: '' })
  project.provide('siteFolder', folder)
  return () => rmSync(folder, { recursive: true, force: true })
}
