import { use, useEffect, useState } from 'react'
import { loadLatestRelease, type LatestRelease } from './release'
import { ReleaseDataContext } from './releaseData'

/** What {@link useLatestRelease} reports. */
export interface LatestReleaseState {
  /** `true` until GitHub has answered (or failed to). */
  loading: boolean
  /** The latest release, or `null` while loading or when the lookup failed. */
  release: LatestRelease | null
}

/**
 * Gives the latest release: at first the one the static page was made with, if any, then what GitHub
 * answers, so a release that is newer than the page is found too. Components that render before the
 * answer arrives should show the fallback links; they re-render when it does.
 *
 * @returns the loading flag and the release, if any
 */
export function useLatestRelease(): LatestReleaseState {
  const built = use(ReleaseDataContext)?.latest ?? null
  const [state, setState] = useState<LatestReleaseState>({ loading: !built, release: built })

  useEffect(() => {
    let active = true
    void loadLatestRelease().then((release) => {
      if (active) setState((shown) => ({ loading: false, release: release ?? shown.release }))
    })
    return () => {
      active = false
    }
  }, [])

  return state
}
