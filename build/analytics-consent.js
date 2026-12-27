/**
 * Asks visitors whether Google Analytics may be used, and loads it only after they agree. Until then
 * nothing is requested from Google and no cookie is set.
 *
 * `build/analytics.ts` publishes this file with the site and adds it to every page. It runs in the
 * browser as it is, outside React, because support.html and privacy.html do not use React.
 */
;(() => {
  /** Where the choice is kept: `granted`, `denied`, or nothing when the visitor was not asked yet. */
  const KEY = 'netlet-analytics'
  const id = document.currentScript.dataset.measurementId
  let loaded = false
  let banner = null
  /** The button that opened the banner again, if any. */
  let opener = null

  const STYLE = `
    .consent {
      position: fixed; z-index: 90; inset: auto 0 0; padding: 14px 20px;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px 24px;
      font: 1rem/1.5 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      color: #334155; color: light-dark(#334155, #cbd5e1);
      background: #f5f8ff; background: light-dark(#f5f8ff, #131d31);
      border-top: 1px solid #74808f;
    }
    .consent p { margin: 0; flex: 0 1 42rem; }
    .consent a { color: #1d4ed8; color: light-dark(#1d4ed8, #9cc6ff); }
    .consent div { display: flex; gap: 12px; }
    .consent button {
      font: inherit; font-weight: 600; min-width: 6.5rem; padding: 8px 18px; border: 0; border-radius: 999px;
      color: #fff; background: #2563eb; cursor: pointer;
    }
    .consent button:hover { background: #1d4ed8; }
    .consent :focus-visible { outline: 3px solid #c2410c; outline-color: light-dark(#c2410c, #f97316); outline-offset: 2px; }
    /* Compact on phones, upright or sideways. */
    @media (max-width: 640px), (max-height: 480px) {
      .consent { padding: 10px 16px; gap: 8px 16px; font-size: 0.875rem; line-height: 1.4; }
      .consent button { min-width: 5.5rem; padding: 6px 14px; }
      .consent span { display: none; }
    }
    @media (min-width: 480px) and (max-height: 480px) {
      .consent { flex-wrap: nowrap; }
    }
    /* Never over the open menu, which is a dropdown up to this width (src/index.css). Still takes up its
       room, so that makeRoom can measure it. */
    @media (max-width: 1020px) {
      :root:has(.nav-toggle[aria-expanded='true']) .consent { visibility: hidden; }
    }
  `

  /** Reads the saved choice; a browser that blocks storage has none. */
  const savedChoice = () => {
    try {
      return localStorage.getItem(KEY)
    } catch {
      return null
    }
  }

  /** Loads Google Analytics, or turns it on again. Its features for advertising stay off. */
  const start = () => {
    window[`ga-disable-${id}`] = false
    if (loaded) return
    loaded = true
    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag() {
      // Google's script needs the `arguments` object itself, not an array.
      window.dataLayer.push(arguments)
    }
    window.gtag('js', new Date())
    window.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false })
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`
    document.head.append(script)
  }

  /** Turns Google Analytics off and deletes its cookies. */
  const stop = () => {
    window[`ga-disable-${id}`] = true
    const labels = location.hostname.split('.')
    const domains = ['', ...labels.map((_, index) => `; domain=${labels.slice(index).join('.')}`)]
    for (const cookie of document.cookie.split('; ')) {
      const name = cookie.split('=')[0]
      if (!/^_ga(_|$)/.test(name)) continue
      for (const domain of domains) document.cookie = `${name}=; max-age=0; path=/${domain}`
    }
  }

  /** Keeps the end of the page, and elements that get the focus, clear of the banner. */
  const makeRoom = () => {
    const height = banner ? `${banner.offsetHeight}px` : ''
    document.body.style.paddingBottom = height
    document.documentElement.style.scrollPaddingBottom = height
  }

  /** Removes the banner. */
  const close = () => {
    banner?.remove()
    banner = null
    makeRoom()
    opener?.focus()
    opener = null
  }

  /**
   * Does what the visitor chose.
   *
   * @param {string | null} choice - `granted` starts Google Analytics, anything else stops it
   */
  const apply = (choice) => (choice === 'granted' ? start() : stop())

  /**
   * Saves and applies an answer.
   *
   * @param {'granted' | 'denied'} choice - the answer
   */
  const answer = (choice) => {
    try {
      localStorage.setItem(KEY, choice)
    } catch {
      // Without storage the answer holds for this page only.
    }
    apply(choice)
    close()
  }

  /** Shows the banner, first in the page so that the keyboard reaches it at once. */
  const ask = () => {
    if (banner) return
    banner = document.createElement('section')
    banner.className = 'consent'
    banner.setAttribute('aria-label', 'Analytics cookies')
    banner.tabIndex = -1
    banner.innerHTML = `
      <p>May we use Google Analytics to see how this website is used? It sets cookies and sends data about your
        visit to Google. <span>The NetLet app has no analytics.</span> <a href="/privacy.html#website">Privacy policy</a></p>
      <div><button type="button">Decline</button><button type="button">Accept</button></div>`
    const [decline, accept] = banner.querySelectorAll('button')
    decline.addEventListener('click', () => answer('denied'))
    accept.addEventListener('click', () => answer('granted'))
    document.body.prepend(banner)
    makeRoom()
  }

  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)
  window.addEventListener('resize', makeRoom)

  // An answer given in another tab holds here too.
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY || !event.newValue) return
    apply(event.newValue)
    close()
  })

  // The button in privacy.html to change the choice.
  const settings = document.getElementById('analytics-settings')
  if (settings) {
    settings.hidden = false
    settings.addEventListener('click', () => {
      ask()
      opener = settings
      banner.focus()
    })
  }

  const saved = savedChoice()
  if (saved) apply(saved)
  else ask()
})()
