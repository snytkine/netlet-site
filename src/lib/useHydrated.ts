import { useSyncExternalStore } from 'react'

/** There is nothing to subscribe to: the value changes only once, when React has taken over the page. */
const subscribe = () => () => undefined

/**
 * Tells whether React runs in the browser and has taken over the static HTML of the page.
 *
 * The first render in the browser must equal the static HTML. What only the browser knows (the
 * visitor's system, the current year) may be shown only once this is `true`.
 *
 * @returns `false` in the static HTML and in the first render over it, `true` afterwards
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
