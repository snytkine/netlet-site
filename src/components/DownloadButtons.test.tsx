import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { APP_STORE_URL, RELEASES_DOWNLOAD_PREFIX, RELEASES_PAGE_URL } from '../config/site'
import DownloadButtons from './DownloadButtons'

/** Makes the release lookup succeed with the given assets. */
function stubRelease(assets: { name: string; size: number }[]) {
  const body = {
    tag_name: 'v0.2.0',
    assets: assets.map((a) => ({ ...a, browser_download_url: `${RELEASES_DOWNLOAD_PREFIX}v0.2.0/${a.name}` })),
  }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) }))
}

describe('DownloadButtons', () => {
  it('links to the Mac App Store, and to the Windows installer with version, size and checksum', async () => {
    stubRelease([
      { name: 'netlet_0.2.0_universal.dmg', size: 20 * 1024 * 1024 },
      { name: 'netlet_0.2.0_universal.dmg.sha256', size: 90 },
      { name: 'netlet_0.2.0_x64-setup.exe', size: 5 * 1024 * 1024 },
      { name: 'netlet_0.2.0_x64-setup.exe.sha256', size: 90 },
    ])
    render(<DownloadButtons />)
    expect(screen.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute('href', RELEASES_PAGE_URL)
    await vi.waitFor(() =>
      expect(screen.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute(
        'href',
        `${RELEASES_DOWNLOAD_PREFIX}v0.2.0/netlet_0.2.0_x64-setup.exe`,
      ),
    )
    // The disk image of the release is not offered: the App Store has the Mac version.
    expect(screen.getByRole('link', { name: 'Get it on the Mac App Store' })).toHaveAttribute('href', APP_STORE_URL)
    expect(screen.getByText(/NetLet Chat · macOS 12 or later/)).toBeInTheDocument()
    expect(screen.queryByText(/20\.0 MB/)).not.toBeInTheDocument()
    expect(screen.getByText(/Version 0\.2\.0 · 5\.0 MB/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'SHA-256' })).toHaveLength(1)
  })

  it('keeps the releases page link for a platform that has no installer yet', async () => {
    stubRelease([{ name: 'netlet_0.2.0_universal.dmg', size: 1024 }])
    render(<DownloadButtons />)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    await Promise.resolve()
    expect(screen.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute('href', RELEASES_PAGE_URL)
    expect(screen.queryByText(/Version/)).not.toBeInTheDocument()
  })

  it('falls back to the releases page and explains it when the lookup fails', async () => {
    render(<DownloadButtons showStatus />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent(/Could not check for the latest version/)
    expect(screen.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute('href', RELEASES_PAGE_URL)
  })

  it('stays quiet about a failed lookup unless asked to show it', async () => {
    render(<DownloadButtons />)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    await Promise.resolve()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
