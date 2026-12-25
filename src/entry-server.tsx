/**
 * What `build/prerender.ts` needs of the site to write its static pages. Built for Node, never part
 * of the browser bundle.
 */
/* oxlint-disable react/only-export-components -- fast refresh never loads this file */
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App'
import { ReleaseDataContext, type ReleaseData } from './lib/releaseData'

export { PAGES } from './config/pages'
export { fetchReleaseData } from './lib/releaseData'
export { notFoundHtml, pageFile, pageHtml } from './lib/staticHtml'

/**
 * Renders a page as the browser first shows it.
 *
 * @param path - router path; not one that redirects, because a redirect renders nothing
 * @param data - the releases to show
 * @returns the HTML of the page
 */
export function render(path: string, data: ReleaseData | null): string {
  return renderToString(
    <ReleaseDataContext value={data}>
      <StaticRouter location={path}>
        <App />
      </StaticRouter>
    </ReleaseDataContext>,
  )
}
