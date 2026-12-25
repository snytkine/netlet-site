import { ALL_RELEASES_URL, RELEASES_API_URL, RELEASES_DOWNLOAD_PREFIX } from '../config/site'
import type { ReleaseData } from '../lib/releaseData'
import { parseLatestRelease } from '../lib/release'
import { parseReleaseNotes } from '../lib/releaseNotes'

/** A file of the sample release, as the GitHub API describes it. */
const asset = (name: string, size: number) => ({
  name,
  size,
  browser_download_url: `${RELEASES_DOWNLOAD_PREFIX}v9.8.7/${name}`,
})

/** Releases as the GitHub API describes them, newest first. */
export const sampleReleases = [
  {
    tag_name: 'v9.8.7',
    published_at: '2030-02-03T10:00:00Z',
    html_url: `${ALL_RELEASES_URL}/tag/v9.8.7`,
    body: '### Features\n\n* **ui:** a sample feature',
    assets: [
      asset('Netlet_9.8.7_universal.dmg', 14_000_000),
      asset('Netlet_9.8.7_x64-setup.exe', 5_000_000),
      asset('Netlet_9.8.7_x64-setup.exe.sha256', 94),
    ],
  },
  {
    tag_name: 'v9.8.0',
    published_at: '2030-01-02T10:00:00Z',
    html_url: `${ALL_RELEASES_URL}/tag/v9.8.0`,
    body: 'An older version </script><img src=x onerror=alert(1)>',
    assets: [],
  },
]

/** Stands in for `fetch` with a GitHub that has the sample releases. */
export const sampleGitHub: typeof fetch = (input) =>
  Promise.resolve(Response.json(input === RELEASES_API_URL ? sampleReleases[0] : sampleReleases))

/** The release data a static page is made with. */
export const sampleReleaseData: ReleaseData = {
  latest: parseLatestRelease(sampleReleases[0])!,
  notes: parseReleaseNotes(sampleReleases)!,
}
