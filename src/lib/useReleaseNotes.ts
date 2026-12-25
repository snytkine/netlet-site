import { use, useEffect, useState } from 'react'
import { loadReleaseNotes, type ReleaseNotes } from './releaseNotes'
import { ReleaseDataContext } from './releaseData'

/** What {@link useReleaseNotes} reports. */
export interface ReleaseNotesState {
  /** `true` until GitHub has answered (or failed to). */
  loading: boolean
  /** The newest releases, an empty list when none is published, or `null` while loading or when the lookup failed. */
  releases: ReleaseNotes[] | null
}

/**
 * Gives the release notes: at first those the static page was made with, if any, then what GitHub
 * answers. Components that render before the
 * answer arrives should show a loading note; they re-render when it does.
 *
 * @returns the loading flag and the releases, if any
 */
export function useReleaseNotes(): ReleaseNotesState {
  const built = use(ReleaseDataContext)?.notes ?? null
  const [state, setState] = useState<ReleaseNotesState>({ loading: !built, releases: built })

  useEffect(() => {
    let active = true
    void loadReleaseNotes().then((releases) => {
      if (active) setState((shown) => ({ loading: false, releases: releases ?? shown.releases }))
    })
    return () => {
      active = false
    }
  }, [])

  return state
}
