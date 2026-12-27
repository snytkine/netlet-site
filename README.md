# NetLet chat website

Marketing and documentation site for **NetLet chat**, a local network messaging app.
Built with React 19, TypeScript, Vite, React Router and three.js.

## Scripts

| Command            | Purpose                                  |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Dev server at http://localhost:5173/ |
| `npm run build`    | Type-check and build to `dist/`          |
| `npm run build:static` | Build, then write the static pages, `sitemap.xml` and `robots.txt` |
| `npm run lint`     | Oxlint and Stylelint                     |
| `npm test`         | All tests (Vitest), with the HTML and accessibility checks; needs Google Chrome |
| `npm run coverage` | Tests with coverage report               |

## Structure

- `src/pages` – Home, Features, Use Cases (home / office / events views), User Manual (7 sub-sections), FAQs, Download
- `src/components` – layout, canvas logo (`MeshLogo`), three.js hero (`HeroScene`), SVG diagrams, mock screenshots
- `src/lib` – pure, tested logic (mesh simulation, scene geometry, diagram layouts, hooks)
- `src/data/content.ts` – all marketing and manual copy
- `src/config/site.ts` – download links: the Mac App Store (`APP_STORE_URL`) and the GitHub releases for Windows
- `src/config/pages.ts` – every page with its title and description, for the static pages and the sitemap

### Replacing manual screenshots

Each manual step renders a stylised mock until a real image is provided. Put the image in
`public/screenshots/` and set `screenshot: '/screenshots/<file>.png'` on the step in `src/data/content.ts`.

## Production build: minification and obfuscation

`npm run build` minifies JS, CSS and `index.html`, strips `console.*` calls, emits no source maps and
obfuscates our own code (`build/plugins.ts`). Vendor code (`vendor`, `three` chunks) is minified but not
obfuscated, since obfuscating it would only bloat it. Dev server and tests are unaffected.

## Static pages

Every page is published as an HTML file with its full text, so it opens with status 200, can be read
without JavaScript and is found by search engines. React then takes the page over in the browser.

- `src/config/pages.ts` lists the pages. Use cases and manual sections are added from
  `src/data/content.ts`; any other new route must be added there.
- `build/prerender.ts` (`npm run prerender`) writes the pages and `404.html`. It reads the newest Windows
  installer and the release notes from GitHub, and fails when GitHub does not answer.
- `build/sitemap.ts` (`npm run sitemap`) writes `sitemap.xml` and `robots.txt`.
- The first render in the browser must equal the static HTML. What only the browser knows (theme, system,
  current year) may be shown only after that; see `src/lib/useHydrated.ts`. `src/entry-server.test.tsx`
  checks this for every page.

## Google Analytics

The deploy workflow passes the repository variable `GA_MEASUREMENT_ID` (**Settings → Secrets and variables →
Actions → Variables**) to `npm run prerender`, which adds `build/analytics-consent.js` to every HTML
page (`build/analytics.ts`). That script shows a banner and loads Google Analytics only after the visitor
accepts. The choice can be changed in `public/privacy.html`, which also describes the data; keep the two in step. Local and CI builds do not set it, so they have no analytics. Visits to further
pages without a page load are counted by the GA4 setting **Enhanced measurement → Page views → Page changes
based on browser history events**, which must stay on.

## HTML and accessibility checks

`npm test` first builds the whole site into a temporary folder (`build/testSite.ts`). Then

- `build/html.test.ts` validates every HTML file with html-validate (rules in `.htmlvalidate.json`);
- `build/a11y.test.ts` opens every page in Google Chrome, light and dark, on a desktop and a 320 pixel wide
  screen, and checks it with axe for WCAG 2.2 A and AA. It also tests focus, keyboard and contrast of controls.

Automatic checks find only part of all accessibility problems. Try larger changes with the keyboard and a
screen reader too.

## Pre-commit hook

`.githooks/pre-commit` runs `npm run lint` and `npm test` before every commit. `npm install` turns it on. To
skip it once, use `git commit --no-verify`.

## Deployment (GitHub Pages)

- Development happens on `develop`; `.github/workflows/ci.yml` lints, tests and builds it.
- `.github/workflows/deploy.yml` deploys **only** from `main` (a direct commit or a merge into `main`).
- The workflow writes the static pages, see below; `404.html` answers unknown addresses.
- `.github/workflows/release-published.yml` deploys again when a release changes. No token is needed.
- One-time setup: repository **Settings → Pages → Source: GitHub Actions**.
