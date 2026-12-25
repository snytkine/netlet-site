import { DOWNLOADS, detectPlatform } from '../config/site'
import { formatSize } from '../lib/release'
import { useHydrated } from '../lib/useHydrated'
import { useLatestRelease } from '../lib/useLatestRelease'

/** Props of {@link DownloadButtons}. */
interface DownloadButtonsProps {
  /** Show a note under the buttons when the latest version could not be looked up. */
  showStatus?: boolean
}

/**
 * Download buttons for each supported platform. The visitor's platform, when detected,
 * is listed first and highlighted.
 *
 * The Mac button opens the Mac App Store. The Windows button links straight to the installer of the
 * latest release, with the version, the file size and a link to the SHA-256 checksum; as long as no
 * release is known, it links to the releases page.
 *
 * @param props - see {@link DownloadButtonsProps}
 */
export default function DownloadButtons({ showStatus = false }: DownloadButtonsProps) {
  // The static HTML is the same for everybody, so the visitor's platform moves up after that.
  const detected = useHydrated() ? detectPlatform(navigator.userAgent) : null
  const { loading, release } = useLatestRelease()
  const ordered = [...DOWNLOADS].sort((a, b) => Number(b.platform === detected) - Number(a.platform === detected))
  return (
    <>
      <ul className="download-list">
        {ordered.map((option) => {
          const asset = option.source === 'release' ? release?.assets[option.platform] : undefined
          return (
            <li key={option.platform} className="download-card">
              <a
                className={`button${option.platform === detected ? '' : ' button--secondary'}`}
                href={asset?.url ?? option.url}
                rel="noreferrer"
              >
                {option.label}
              </a>
              <span className="download-card__req">{option.requirement}</span>
              {release && asset && (
                <span className="download-card__req">
                  Version {release.version} · {formatSize(asset.size)}
                  {asset.checksumUrl && (
                    <>
                      {' · '}
                      <a href={asset.checksumUrl} rel="noreferrer">
                        SHA-256
                      </a>
                    </>
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {showStatus && !loading && !release && (
        <p className="download-note" role="status">
          Could not check for the latest version. The Windows button opens the releases page, where you can pick the
          installer.
        </p>
      )}
    </>
  )
}
