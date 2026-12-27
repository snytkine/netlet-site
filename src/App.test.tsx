import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { APP_STORE_URL } from './config/site'
import { MANUAL, USE_CASES } from './data/content'

/** Renders the app at the given path. */
function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

/** Finishes the exit animation of the page transition, which jsdom never runs by itself. */
function finishPageTransition() {
  fireEvent.animationEnd(document.querySelector('.page-transition')!)
}

describe('routing', () => {
  it('renders the home page with hero, features and use cases', async () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Skip the Internet/)
    expect(screen.getByRole('heading', { name: /Why NetLet/ })).toBeInTheDocument()
    expect(screen.getByText(/When the Internet drops, NetLet still works/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Get NetLet/ })).toBeInTheDocument()
    expect(await screen.findAllByRole('link', { name: /Learn more/ })).toHaveLength(3)
  })

  it('renders the features page', () => {
    renderAt('/features')
    expect(screen.getByRole('heading', { level: 1, name: 'Features' })).toBeInTheDocument()
    expect(screen.getByText('Works without the Internet')).toBeInTheDocument()
  })

  it('redirects /use-cases to the first use case', () => {
    renderAt('/use-cases')
    expect(screen.getByRole('heading', { level: 2, name: USE_CASES[0].title })).toBeInTheDocument()
  })

  it.each(USE_CASES)('renders the $slug use-case view', (useCase) => {
    renderAt(`/use-cases/${useCase.slug}`)
    expect(screen.getByRole('heading', { level: 2, name: useCase.title })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('img')).toBeInTheDocument()
    expect(document.title).toContain(useCase.title)
  })

  it('words the office summary generically on the home page and on the office page', () => {
    const summary = 'Multiple computers, one mesh. Chats never leave the local network.'
    const { unmount } = renderAt('/')
    expect(screen.getByText(summary)).toBeInTheDocument()
    unmount()
    renderAt('/use-cases/office')
    expect(screen.getByText(summary)).toBeInTheDocument()
    expect(screen.queryByText(/Seven computers/)).not.toBeInTheDocument()
  })

  it('asks the kids, not dinner, to come to the table on the home use-case page', () => {
    renderAt('/use-cases/home')
    expect(screen.getByText(/Ask kids to come to the table/)).toBeInTheDocument()
    expect(screen.queryByText(/Ask dinner/)).not.toBeInTheDocument()
  })

  it('shows 404 for an unknown use case or manual section', () => {
    renderAt('/use-cases/nope')
    expect(screen.getByRole('heading', { name: /404/ })).toBeInTheDocument()
  })

  it('redirects /manual to the first section', () => {
    renderAt('/manual')
    expect(screen.getByRole('heading', { level: 2, name: MANUAL[0].title })).toBeInTheDocument()
  })

  it.each(MANUAL)('renders the manual section "$title" with a screenshot per step', (section) => {
    renderAt(`/manual/${section.slug}`)
    expect(screen.getByRole('heading', { level: 2, name: section.title })).toBeInTheDocument()
    const steps = screen.getAllByRole('listitem').filter((li) => li.classList.contains('step'))
    expect(steps).toHaveLength(section.steps.length)
    for (const step of steps) expect(within(step).getByRole('img')).toBeInTheDocument()
  })

  it('lists all seven manual sub-sections', () => {
    renderAt('/manual/hosting-chats')
    const nav = screen.getByRole('navigation', { name: 'Manual sections' })
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Hosting chats',
      'Joining chat',
      'Chat topology',
      'Chat history',
      'Chat settings',
      'Chat security',
      'Chat privacy',
    ])
  })

  it('uses a real screenshot image when one is configured', () => {
    const original = MANUAL[0].steps[0].screenshot
    MANUAL[0].steps[0].screenshot = '/screenshots/host.png'
    renderAt('/manual/hosting-chats')
    expect(screen.getByAltText(MANUAL[0].steps[0].alt)).toHaveAttribute('src', '/screenshots/host.png')
    MANUAL[0].steps[0].screenshot = original
  })

  it('renders the empty FAQs page', () => {
    renderAt('/faqs')
    expect(screen.getByRole('heading', { level: 1, name: 'FAQs' })).toBeInTheDocument()
  })

  it('renders the download page with the Mac App Store and Windows buttons', () => {
    renderAt('/download')
    expect(screen.getByRole('link', { name: 'Get it on the Mac App Store' })).toHaveAttribute('href', APP_STORE_URL)
    expect(screen.getByRole('link', { name: 'NetLet Chat' })).toHaveAttribute('href', APP_STORE_URL)
    expect(screen.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute('href')
  })

  it('explains first launch, checksums and privacy on the download page', () => {
    renderAt('/download')
    expect(screen.getByRole('heading', { name: 'Before you install' })).toBeInTheDocument()
    expect(screen.getByText(/SmartScreen/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument()
  })

  it('links to the release notes and to the older releases on GitHub under the download buttons', () => {
    renderAt('/download')
    expect(screen.getByRole('link', { name: 'Release notes' })).toHaveAttribute('href', '/release-notes')
    expect(screen.getByRole('link', { name: 'Older releases' })).toHaveAttribute(
      'href',
      'https://github.com/snytkine/netlet-site/releases',
    )
  })

  it('renders the release notes page at /release-notes', async () => {
    renderAt('/release-notes')
    expect(screen.getByRole('heading', { level: 1, name: 'Release notes' })).toBeInTheDocument()
    expect(await screen.findByText(/Could not load the release notes/)).toBeInTheDocument()
  })

  it('lists the visitor’s detected platform first', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    renderAt('/download')
    const links = screen.getAllByRole('link', { name: /Download for|on the Mac App Store/ })
    expect(links[0]).toHaveTextContent('Windows')
    vi.restoreAllMocks()
  })

  it('renders 404 for unknown routes', () => {
    renderAt('/does-not-exist')
    expect(screen.getByRole('heading', { name: /404/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toBeInTheDocument()
  })
})

describe('navigation', () => {
  it('has the required sections in the header', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    const labels = within(nav).getAllByRole('link').map((a) => a.textContent)
    expect(labels).toEqual(['Features', 'Use Cases', 'User Manual', 'FAQs', 'Download'])
  })

  it('navigates between pages and scrolls to top', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.click(within(screen.getByRole('navigation', { name: 'Primary' })).getByText('FAQs'))
    finishPageTransition()
    expect(screen.getByRole('heading', { level: 1, name: 'FAQs' })).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('animates the old page out before showing the new one', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.click(within(screen.getByRole('navigation', { name: 'Primary' })).getByText('User Manual'))
    expect(document.querySelector('.page-transition')).toHaveClass('page-transition--exit')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Skip the Internet/)
    finishPageTransition()
    expect(document.querySelector('.page-transition')).toHaveClass('page-transition--enter')
    expect(screen.getByRole('heading', { level: 2, name: MANUAL[0].title })).toBeInTheDocument()
  })

  it('shows a glass icon next to every navigation entry', () => {
    renderAt('/')
    const links = within(screen.getByRole('navigation', { name: 'Primary' })).getAllByRole('link')
    const icons = links.map((a) => a.querySelector('.glass-icon')?.className)
    expect(icons).toEqual([
      'glass-icon glass-icon--features',
      'glass-icon glass-icon--use-cases',
      'glass-icon glass-icon--manual',
      'glass-icon glass-icon--faqs',
      undefined,
    ])
  })

  it('switches between light and dark mode from the header', async () => {
    const user = userEvent.setup()
    renderAt('/')
    const toggle = within(screen.getByRole('banner')).getByRole('switch', { name: 'Dark mode' })
    expect(document.documentElement.dataset.theme).toBe('light')
    await user.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    await user.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('toggles the mobile menu and closes it after navigating', async () => {
    const user = userEvent.setup()
    renderAt('/')
    const toggle = screen.getByRole('button', { name: /open menu/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(screen.getByRole('button', { name: /close menu/i })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('navigation', { name: 'Primary' })).toHaveClass('nav--open')
    await user.click(within(screen.getByRole('navigation', { name: 'Primary' })).getByText('Features'))
    expect(screen.getByRole('navigation', { name: 'Primary' })).not.toHaveClass('nav--open')
  })

  it('includes a skip link and a footer', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    expect(screen.getByRole('contentinfo')).toHaveTextContent(/NetLet chat/)
  })

  it('has no link to the website source in the footer', () => {
    renderAt('/')
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/privacy.html'])
    expect(footer).not.toHaveTextContent(/GitHub/i)
  })
})
