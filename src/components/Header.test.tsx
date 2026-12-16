import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../app/ThemeProvider'
import { AuthContext, type AuthContextValue } from '../features/auth/context'
import { renderWithQuery } from '../test/render'
import { server } from '../test/server'
import { Header } from './Header'

const location = (id: string, name: string, isActive = true, hasWaterHeater = false) => ({
  id,
  name,
  address: 'Somewhere 1',
  hasWaterHeater,
  zone: 'NO1',
  serialNumber: `SN-${id}`,
  hasNorgesPriceAgreement: false,
  isActive,
  role: 'Owner',
  meters: [],
})

function auth(roles: string[], logout = () => {}): AuthContextValue {
  return {
    isAuthenticated: true,
    isLoading: false,
    email: 'ola.nordmann@example.com',
    roles,
    login: async () => {},
    logout,
    mustChangePassword: false,
  }
}

function renderHeader(
  roles: string[],
  locations = [location('l1', 'Home')],
  options: { logout?: () => void; path?: string } = {},
) {
  server.use(http.get('*/api/locations', () => HttpResponse.json(locations)))
  localStorage.clear()
  return renderWithQuery(
    <ThemeProvider>
      <AuthContext.Provider value={auth(roles, options.logout)}>
        <MemoryRouter initialEntries={[options.path ?? '/']}>
          <Header />
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  )
}

describe('Header', () => {
  it('shows who is signed in: initials, email and role', () => {
    renderHeader(['User'])

    expect(screen.getByText('ON')).toBeInTheDocument()
    expect(screen.getByText('ola.nordmann@example.com')).toBeInTheDocument()
    expect(screen.getByText('User')).toBeInTheDocument()
  })

  it('names the highest role: Power user, or Administrator (spec 025)', () => {
    const { unmount } = renderHeader(['User', 'PowerUser'])
    expect(screen.getByText('Power user')).toBeInTheDocument()
    unmount()

    renderHeader(['Admin', 'User', 'PowerUser'])
    expect(screen.getByText('Administrator')).toBeInTheDocument()
  })

  it('shows no menu button to a regular user', () => {
    renderHeader(['User'])

    expect(screen.queryByRole('button', { name: 'Open menu' })).not.toBeInTheDocument()
  })

  it('offers the menu with the administration pages to an administrator', async () => {
    const user = userEvent.setup()
    renderHeader(['Admin'])

    await user.click(screen.getByRole('button', { name: 'Open menu' }))

    const menu = screen.getByRole('dialog', { name: 'Menu' })
    expect(within(menu).getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'My locations' })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Users' })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Locations' })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Norgespris' })).toHaveAttribute(
      'href',
      '/admin/norgespris',
    )
    expect(within(menu).getByRole('link', { name: 'Taxes and VAT' })).toHaveAttribute(
      'href',
      '/admin/price-rates',
    )
    expect(within(menu).getByRole('link', { name: 'Grid tariffs' })).toHaveAttribute(
      'href',
      '/admin/grid-tariffs',
    )
    expect(within(menu).getByRole('link', { name: 'Location pricing' })).toHaveAttribute(
      'href',
      '/admin/location-pricing',
    )
  })

  it('offers to change your own name and password in the account panel (spec 025)', async () => {
    const user = userEvent.setup()
    renderHeader(['User'])

    await user.click(screen.getByRole('button', { name: /Account/ }))
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('dialog', { name: 'Change password' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  })

  it('opens the account panel from the user chip and signs out', async () => {
    const logout = vi.fn()
    const user = userEvent.setup()
    renderHeader(['User'], undefined, { logout })

    await user.click(screen.getByRole('button', { name: /Account/ }))
    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(logout).toHaveBeenCalledOnce()
  })

  it('closes a panel with Escape and returns focus to its button', async () => {
    const user = userEvent.setup()
    renderHeader(['Admin'])
    const opener = screen.getByRole('button', { name: 'Open menu' })

    await user.click(opener)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('cycles the theme button and says what is shown', async () => {
    const user = userEvent.setup()
    renderHeader(['User'])

    await user.click(screen.getByRole('button', { name: /Theme: follow device/ }))

    expect(screen.getByRole('button', { name: /Theme: light/ })).toBeInTheDocument()
  })

  it('switches location from a dropdown when the user has several active locations', async () => {
    const user = userEvent.setup()
    renderHeader(['User'], [location('l1', 'Home'), location('l2', 'Cabin')])

    await user.click(await screen.findByRole('button', { name: /Home.*Switch location/ }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitemradio', { name: 'Home' })).toBeChecked()
    expect(within(menu).getByRole('menuitem', { name: 'All locations' })).toBeInTheDocument()

    await user.click(within(menu).getByRole('menuitemradio', { name: 'Cabin' }))

    expect(
      await screen.findByRole('button', { name: /Cabin.*Switch location/ }),
    ).toBeInTheDocument()
    expect(localStorage.getItem('ams.selectedLocation')).toBe('l2')
  })

  it('shows a single location as plain text, without a switcher', async () => {
    renderHeader(['User'], [location('l1', 'Home'), location('l2', 'Cabin', false)])

    expect(await screen.findByText('Home')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Switch location/ })).not.toBeInTheDocument()
  })
  describe('on the Heater tab (spec 021)', () => {
    const twoHeaters = [
      location('l1', 'Home', true, true),
      location('l2', 'Cabin', true, true),
      location('l3', 'Flat', true, false),
    ]

    it('names the heater and lists only the locations with a heater, then All heaters', async () => {
      const user = userEvent.setup()
      renderHeader(['User'], twoHeaters, { path: '/water-heater' })

      await user.click(await screen.findByRole('button', { name: /Home.*Switch heater/ }))
      const menu = await screen.findByRole('menu')

      expect(screen.getByText('OSO water heater · Somewhere 1')).toBeInTheDocument()
      expect(within(menu).getByRole('menuitemradio', { name: 'Home' })).toBeChecked()
      expect(within(menu).getByRole('menuitemradio', { name: 'Cabin' })).not.toBeChecked()
      expect(within(menu).queryByRole('menuitemradio', { name: 'Flat' })).not.toBeInTheDocument()
      expect(within(menu).getByRole('menuitemradio', { name: 'All heaters' })).not.toBeChecked()
    })

    it('selects the picked heater for the whole app', async () => {
      const user = userEvent.setup()
      renderHeader(['User'], twoHeaters, { path: '/water-heater' })

      await user.click(await screen.findByRole('button', { name: /Home.*Switch heater/ }))
      await user.click(await screen.findByRole('menuitemradio', { name: 'Cabin' }))

      expect(
        await screen.findByRole('button', { name: /Cabin.*Switch heater/ }),
      ).toBeInTheDocument()
      expect(localStorage.getItem('ams.selectedLocation')).toBe('l2')
    })

    it('shows All heaters as the title, marked in the list, without changing the selected location', async () => {
      const user = userEvent.setup()
      renderHeader(['User'], twoHeaters, { path: '/water-heater/all' })

      await user.click(await screen.findByRole('button', { name: /All heaters.*Switch heater/ }))
      const menu = await screen.findByRole('menu')

      expect(screen.getByText('2 water heaters')).toBeInTheDocument()
      expect(within(menu).getByRole('menuitemradio', { name: 'All heaters' })).toBeChecked()
      expect(localStorage.getItem('ams.selectedLocation')).toBeNull()
    })

    it('shows a single heater as plain text, without a switcher', async () => {
      renderHeader(['User'], [location('l1', 'Home', true, true), location('l2', 'Flat')], {
        path: '/water-heater',
      })

      expect(await screen.findByText('Home')).toBeInTheDocument()
      expect(screen.getByText('OSO water heater · Somewhere 1')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Switch heater/ })).not.toBeInTheDocument()
    })

    it('keeps the switcher when the selected location has no heater', async () => {
      const user = userEvent.setup()
      renderHeader(
        ['User'],
        [
          location('l3', 'Flat'),
          location('l1', 'Home', true, true),
          location('l2', 'Cabin', true, true),
        ],
        { path: '/water-heater' },
      )

      expect(await screen.findByRole('button', { name: /Flat.*Switch heater/ })).toBeInTheDocument()
      expect(screen.getByText('Somewhere 1 · price zone NO1')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: /Flat.*Switch heater/ }))
      expect(await screen.findByRole('menuitemradio', { name: 'Home' })).toBeInTheDocument()
    })

    it('still lists every location with All locations on Now', async () => {
      const user = userEvent.setup()
      renderHeader(['User'], twoHeaters)

      await user.click(await screen.findByRole('button', { name: /Home.*Switch location/ }))

      const menu = await screen.findByRole('menu')
      expect(within(menu).getByRole('menuitemradio', { name: 'Flat' })).toBeInTheDocument()
      expect(within(menu).getByRole('menuitem', { name: 'All locations' })).toBeInTheDocument()
    })
  })
})
