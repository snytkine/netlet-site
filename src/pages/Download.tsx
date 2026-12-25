import { Link } from 'react-router-dom'
import DownloadButtons from '../components/DownloadButtons'
import { ALL_RELEASES_URL, APP_STORE_NAME, APP_STORE_URL } from '../config/site'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/**
 * Download page with a button for each supported platform (the Mac App Store and the Windows installer), notes for first
 * launch on each system, and a privacy statement. Small links under the buttons lead to the release
 * notes page and to the older releases on GitHub.
 */
export default function Download() {
  useDocumentTitle('Download')
  return (
    <div className="container container--narrow page center">
      <h1>Download NetLet</h1>
      <p className="lead">Pick your platform. NetLet is free and needs no account.</p>
      <DownloadButtons showStatus />
      <p className="download-more">
        <Link to="/release-notes">Release notes</Link>
        <span aria-hidden="true"> · </span>
        <a href={ALL_RELEASES_URL} rel="noreferrer">
          Older releases
        </a>
      </p>
      <section className="download-notes" aria-labelledby="download-notes-heading">
        <h2 id="download-notes-heading">Before you install</h2>
        <ul>
          <li>
            <strong>Mac:</strong> install{' '}
            <a href={APP_STORE_URL} rel="noreferrer">
              {APP_STORE_NAME}
            </a>{' '}
            from the Mac App Store, which also keeps it up to date. The first time you start it, macOS asks to allow
            access to your local network: choose Allow, or NetLet cannot find other people on your network.
          </li>
          <li>
            <strong>Windows:</strong> run the downloaded <code>-setup.exe</code>. The installer is not code-signed yet, so
            Windows SmartScreen may say it protected your PC. Choose <em>More info</em>, then <em>Run anyway</em>. Allow
            NetLet through the firewall on private networks when Windows asks.
          </li>
          <li>
            <strong>Check the Windows download:</strong> the installer has a SHA-256 checksum next to it. Compare it with{' '}
            <code>Get-FileHash &lt;file&gt;</code> in PowerShell.
          </li>
        </ul>
        <h2>Privacy</h2>
        <p>
          Your chats only travel between computers on your own local network, and NetLet collects no data. The Mac App
          Store version makes no connections to the Internet at all. The Windows version can ask GitHub whether a newer
          version exists; you can turn this off in Settings. This page asks GitHub for the latest version number when it
          opens, and the release notes page asks GitHub for the notes. More in the{' '}
          <a href="/privacy.html">Privacy Policy</a>.
        </p>
      </section>
    </div>
  )
}
