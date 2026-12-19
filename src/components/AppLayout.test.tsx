import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '../app/ThemeProvider'
import { AuthContext, type AuthContextValue } from '../features/auth/context'
import { renderWithQuery } from '../test/render'
import { server } from '../test/server'
import {
  ALL_DUE,
  statusItem,
  WARNING_NOW,
  warningHandlers,
  type WarningFigures,
} from '../test/warnings'
import { AppLayout } from './AppLayout'

const authAs = (roles: string[]): AuthContextValue => ({
  isAuthenticated: true,
  isLoading: false,
  email: 'someone@sanddata.no',
  roles,
  login: async () => {},
  logout: () => {},
  mustChangePassword: false,
})

const home = (hasWaterHeater?: boolean) => ({
  id: 'l1',
  name: 'Hjemme',
  address: 'Gata 1',
  zone: 'NO1',
  serialNumber: 'SN-l1',
  hasNorgesPriceAgreement: false,
  isActive: true,
  role: 'Owner',
  meters: [],
  ...(hasWaterHeater === undefined ? {} : { hasWaterHeater }),
})

/**
 * Serves the location list and the figures the warnings banner reads (quiet unless `figures` says otherwise), and
 * counts any request for the heater's state, which reads OSO. `selectedId` is the location chosen in the header.
 */
function renderLayout(
  location: ReturnType<typeof home> | ReturnType<typeof home>[],
  roles = ['User'],
  {
    figures = {},
    selectedId,
    path = '/',
  }: { figures?: WarningFigures; selectedId?: string; path?: string } = {},
) {
  const heaterReads = { count: 0 }
  server.use(
    ...warningHandlers(figures),
    http.get('*/api/locations', () =>
      HttpResponse.json(Array.isArray(location) ? location : [location]),
    ),
    http.get('*/api/locations/:id/water-heater', () => {
      heaterReads.count++
      return HttpResponse.json({}, { status: 500 })
    }),
  )
  localStorage.clear()
  if (selectedId) localStorage.setItem('ams.selectedLocation', selectedId)
  renderWithQuery(
    <ThemeProvider>
      <AuthContext.Provider value={authAs(roles)}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<p>Now page</p>} />
              <Route path="/history" element={<p>History page</p>} />
              <Route path="/water-heater/all" element={<p>All heaters page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  )
  return heaterReads
}

describe('AppLayout', () => {
  it('shows the Heater tab from the location list, plain when the heater cannot be read', async () => {
    const heaterReads = renderLayout(home(true))

    const tab = await screen.findByRole('link', { name: /Heater/ })
    await waitFor(() => expect(heaterReads.count).toBeGreaterThan(0))
    expect(tab).not.toHaveClass('text-(--water-heater)')
  })

  it('keeps the Heater tab, highlighted, on All heaters even when the selected location has no heater', async () => {
    const flat = { ...home(false), id: 'l3', name: 'Leilighet' }
    renderLayout([flat, { ...home(true), id: 'l2' }, { ...home(true), id: 'l4' }], ['User'], {
      selectedId: 'l3',
      path: '/water-heater/all',
    })

    const tab = await screen.findByRole('link', { name: /Heater/ })
    expect(tab).toHaveAttribute('href', '/water-heater')
    expect(tab).toHaveAttribute('aria-current', 'page')
  })

  it('has no Heater tab for a location without one', async () => {
    renderLayout(home(false))

    expect(await screen.findByRole('link', { name: /History/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Heater/ })).not.toBeInTheDocument()
  })

  it('has no Heater tab when an older API leaves the flag out', async () => {
    renderLayout(home())

    expect(await screen.findByRole('link', { name: /History/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Heater/ })).not.toBeInTheDocument()
  })

  it('shows the Car tab from the location list when the location has a car charger', async () => {
    renderLayout({ ...home(true), hasEvCharger: true } as ReturnType<typeof home>)

    expect(await screen.findByRole('link', { name: /Car/ })).toHaveAttribute('href', '/ev-charger')
  })

  it('has no Car tab without a car charger, or when an older API leaves the flag out', async () => {
    renderLayout(home(true))

    expect(await screen.findByRole('link', { name: /Heater/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Car/ })).not.toBeInTheDocument()
  })

  it('shows the key reminder banner above the page for an administrator', async () => {
    server.use(
      http.get('*/api/admin/key-reminders', () =>
        HttpResponse.json({
          today: '2026-11-20',
          windowDays: 30,
          items: [
            {
              locationId: 'l1',
              locationName: 'Hjemme',
              kind: 'SensorKey',
              expiresOn: '2026-12-02',
              expiresAt: '2026-12-02T09:14:03Z',
              daysLeft: 12,
              expired: false,
            },
          ],
        }),
      ),
    )
    renderLayout(home(false), ['Admin'])

    const banner = await screen.findByRole('region', { name: 'Keys that expire soon' })
    expect(banner).toHaveTextContent('The sensor key for Hjemme expires in 12 days')
    // Above the page: the banner comes before the page content in the document.
    expect(
      banner.compareDocumentPosition(screen.getByText('Now page')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  describe('warnings', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(WARNING_NOW)
    })
    afterEach(() => vi.useRealTimers())

    const keyReminder = () =>
      server.use(
        http.get('*/api/admin/key-reminders', () =>
          HttpResponse.json({
            today: '2026-11-20',
            windowDays: 30,
            items: [
              {
                locationId: 'l1',
                locationName: 'Hjemme',
                kind: 'SensorKey',
                expiresOn: '2026-12-02',
                expiresAt: '2026-12-02T09:14:03Z',
                daysLeft: 12,
                expired: false,
              },
            ],
          }),
        ),
      )

    it('shows the warnings for everyone with access, before the key reminders', async () => {
      keyReminder()
      renderLayout(home(false), ['Admin'], { figures: ALL_DUE })

      const warnings = await screen.findByRole('region', { name: 'Warnings' })
      const keys = await screen.findByRole('region', { name: 'Keys that expire soon' })
      expect(warnings.compareDocumentPosition(keys) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('shows them to a viewer too', async () => {
      renderLayout({ ...home(false), role: 'Viewer' }, ['User'], { figures: ALL_DUE })

      expect(await screen.findByRole('region', { name: 'Warnings' })).toBeInTheDocument()
    })

    it("shows the selected location's warnings", async () => {
      const hytta = { ...home(false), id: 'l2', name: 'Hytta', serialNumber: 'SN-l2' }
      renderLayout([home(false), hytta], ['User'], {
        figures: { ...ALL_DUE, status: [] },
        selectedId: 'l2',
      })

      const warnings = await screen.findByRole('region', { name: 'Warnings' })
      expect(await screen.findByText(/Hytta uses 3,8 kW now/)).toBeInTheDocument()
      expect(warnings).not.toHaveTextContent('Hjemme')
    })

    it("shows the cabin's over-the-limit line on every page while Hjemme is selected, and selects the cabin", async () => {
      const hytta = { ...home(false), id: 'l2', name: 'Hytta', serialNumber: 'SN-l2' }
      renderLayout([home(false), hytta], ['User'], {
        figures: { status: [statusItem({ kwhSoFar: 1084, overLimit: true })] },
        selectedId: 'l1',
        path: '/history',
      })

      const line = await screen.findByRole('link', { name: /^Hytta is over its Norgespris limit/ })
      expect(screen.getByText('History page')).toBeInTheDocument()
      await userEvent.click(line)

      expect(await screen.findByText('Now page')).toBeInTheDocument()
      expect(localStorage.getItem('ams.selectedLocation')).toBe('l2')
    })

    it('shows no warnings without a location', async () => {
      server.use(
        ...warningHandlers(ALL_DUE),
        http.get('*/api/locations', () => HttpResponse.json([])),
      )
      localStorage.clear()
      renderWithQuery(
        <ThemeProvider>
          <AuthContext.Provider value={authAs(['User'])}>
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<p>Now page</p>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        </ThemeProvider>,
      )

      expect(await screen.findByText('Now page')).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Warnings' })).not.toBeInTheDocument()
    })
  })
})
