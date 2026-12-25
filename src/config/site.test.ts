import { describe, expect, it } from 'vitest'
import {
  ALL_RELEASES_URL,
  APP_STORE_URL,
  DOWNLOADS,
  HERO_ANIMATION_SECONDS,
  HERO_BUBBLE_COLORS,
  HERO_BUBBLE_COLORS_MAX,
  RELEASES_API_URL,
  RELEASES_DOWNLOAD_PREFIX,
  RELEASES_LIST_API_URL,
  RELEASES_PAGE_URL,
  RELEASE_NOTES_COUNT,
  detectPlatform,
} from './site'

describe('detectPlatform', () => {
  it('detects macOS', () => {
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605')).toBe('mac')
  })
  it('detects Windows', () => {
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBe('windows')
  })
  it('returns null for mobile and unknown systems', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBeNull()
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14)')).toBeNull()
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)')).toBeNull()
  })
})

describe('DOWNLOADS', () => {
  it('offers Mac and Windows builds', () => {
    expect(DOWNLOADS.map((d) => d.platform)).toEqual(['mac', 'windows'])
  })
  it('gets the Mac version from the Mac App Store, in the store of any country', () => {
    expect(DOWNLOADS[0]).toMatchObject({ source: 'app-store', url: APP_STORE_URL })
    expect(APP_STORE_URL).toMatch(/^https:\/\/apps\.apple\.com\/app\/netlet-chat\/id6826196903\?/)
  })
  it('falls back to the latest releases page of the public site repository for Windows', () => {
    expect(DOWNLOADS[1]).toMatchObject({ source: 'release', url: RELEASES_PAGE_URL })
    expect(RELEASES_PAGE_URL).toBe('https://github.com/snytkine/netlet-site/releases/latest')
  })
  it('points the release lookup and download links at the same repository', () => {
    expect(RELEASES_API_URL).toBe('https://api.github.com/repos/snytkine/netlet-site/releases/latest')
    expect(RELEASES_DOWNLOAD_PREFIX).toBe('https://github.com/snytkine/netlet-site/releases/download/')
  })
})

describe('release notes configuration', () => {
  it('links to the releases page and lists the newest releases of the same repository', () => {
    expect(ALL_RELEASES_URL).toBe('https://github.com/snytkine/netlet-site/releases')
    expect(RELEASES_LIST_API_URL).toBe(
      `https://api.github.com/repos/snytkine/netlet-site/releases?per_page=${RELEASE_NOTES_COUNT}`,
    )
  })
  it('shows a sensible number of releases', () => {
    expect(Number.isInteger(RELEASE_NOTES_COUNT)).toBe(true)
    expect(RELEASE_NOTES_COUNT).toBeGreaterThan(0)
    expect(RELEASE_NOTES_COUNT).toBeLessThanOrEqual(100)
  })
})

describe('HERO_ANIMATION_SECONDS', () => {
  it('is a finite, non-negative number of seconds (0 means no automatic stop)', () => {
    expect(Number.isFinite(HERO_ANIMATION_SECONDS)).toBe(true)
    expect(HERO_ANIMATION_SECONDS).toBeGreaterThanOrEqual(0)
  })
})

describe('HERO_BUBBLE_COLORS', () => {
  it('holds between 1 and the maximum number of non-empty colours', () => {
    expect(HERO_BUBBLE_COLORS_MAX).toBe(7)
    expect(HERO_BUBBLE_COLORS.length).toBeGreaterThanOrEqual(1)
    expect(HERO_BUBBLE_COLORS.length).toBeLessThanOrEqual(HERO_BUBBLE_COLORS_MAX)
    for (const color of HERO_BUBBLE_COLORS) expect(color.trim()).not.toBe('')
  })
})
