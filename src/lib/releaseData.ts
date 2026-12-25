import { createContext } from 'react'
import { fetchLatestRelease, type LatestRelease } from './release'
import { fetchReleaseNotes, type ReleaseNotes } from './releaseNotes'

/** What GitHub said about the releases when the static pages were made. */
export interface ReleaseData {
  /** The newest release. */
  latest: LatestRelease
  /** The notes of the newest releases, newest first. */
  notes: ReleaseNotes[]
}

/** The id of the `<script>` element that holds the data in the static pages. */
export const RELEASE_DATA_ID = 'release-data'

/**
 * The releases the static page was made with. The first render in the browser needs the same data as
 * the static HTML. `null` when there is none, as on the development server.
 */
export const ReleaseDataContext = createContext<ReleaseData | null>(null)

/**
 * Asks GitHub for the newest release and the release notes.
 *
 * @param fetchImpl - the `fetch` function to use
 * @returns the data, or `null` when GitHub cannot be reached or has no usable release
 */
export async function fetchReleaseData(fetchImpl: typeof fetch): Promise<ReleaseData | null> {
  const [latest, notes] = await Promise.all([fetchLatestRelease(fetchImpl), fetchReleaseNotes(fetchImpl)])
  return latest && notes ? { latest, notes } : null
}

/**
 * Turns the data into JSON for a `<script>` element. It has no `<`, so no text of a release can end
 * the element.
 *
 * @param data - the release data
 * @returns the JSON text
 */
export function serializeReleaseData(data: ReleaseData): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

/**
 * Reads the data back from a static page. The page is made by this site, so its shape is known.
 *
 * @param page - the document to read
 * @returns the data, or `null` when the page has none
 */
export function readReleaseData(page: Document): ReleaseData | null {
  const text = page.getElementById(RELEASE_DATA_ID)?.textContent
  return text ? (JSON.parse(text) as ReleaseData) : null
}
