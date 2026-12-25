import { useEffect } from 'react'
import { canonicalUrl, findPage } from '../config/pages'

/**
 * Keeps the description and the canonical address in `<head>` in step with the page on screen. The
 * static pages have their own; this is for moving between pages without loading a new one.
 *
 * @param pathname - path of the current page
 */
export function usePageMetadata(pathname: string): void {
  useEffect(() => {
    const page = findPage(pathname)
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!page) {
      // An unknown address must not claim to be another page.
      link?.remove()
      return
    }
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.append(link)
    }
    link.href = canonicalUrl(page)
    document.head.querySelector('meta[name="description"]')?.setAttribute('content', page.description)
  }, [pathname])
}
