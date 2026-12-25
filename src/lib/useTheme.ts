import { useCallback, useEffect, useSyncExternalStore } from 'react'

/** Colour theme of the site. */
export type Theme = 'light' | 'dark'

/** `localStorage` key that remembers the visitor's choice. The script in `index.html` reads it too. */
export const THEME_STORAGE_KEY = 'netlet-theme'

/** Browser toolbar colour (`<meta name="theme-color">`) for each theme; matches `--bg` in `index.css`. */
export const THEME_COLORS: Record<Theme, string> = { light: '#ffffff', dark: '#0b1220' }

/** Components to tell when the theme changes. */
const listeners = new Set<() => void>()

/**
 * Registers a component that shows the theme.
 *
 * @param listener - called after every change
 * @returns a function that removes the listener
 */
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Reads the theme from the document. The inline script in `index.html` sets it before first paint
 * (the saved choice, or else the system setting).
 *
 * @returns the theme currently set on the document, `light` when none is set
 */
function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/**
 * Applies a theme to the document (`data-theme` on `<html>` and the `theme-color` meta tag).
 *
 * @param theme - the theme to show
 */
function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  for (const listener of listeners) listener()
}

/**
 * Gives the site theme, which is kept on the document, and remembers the visitor's choice in
 * `localStorage`. The static HTML is made for the light theme; a visitor with the dark theme gets the
 * right switch as soon as React has taken over the page.
 *
 * @returns the current theme and a function that switches to the other one
 */
export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const theme = useSyncExternalStore<Theme>(subscribe, currentTheme, () => 'light')

  useEffect(() => applyTheme(currentTheme()), [])

  const toggleTheme = useCallback(() => {
    const next: Theme = currentTheme() === 'light' ? 'dark' : 'light'
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Storage can be unavailable (private mode); the toggle still works for this visit.
    }
    applyTheme(next)
  }, [])

  return { theme, toggleTheme }
}
