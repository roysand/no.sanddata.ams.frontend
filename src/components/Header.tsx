import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDownIcon, MenuIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { mainRole, ROLE_LABELS } from '../features/auth/roles'
import { useAuth } from '../features/auth/useAuth'
import { heaterLocations, useSelectedLocation } from '../features/locations'
import { useTheme } from '../app/themeContext'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { AccountPanel } from './AccountPanel'
import { MenuPanel } from './MenuPanel'
import { initialsOf } from './initials'

/** The value of the All heaters item in the switcher's radio group; a location id is never this. */
const ALL_HEATERS = 'all'

const THEME = {
  system: { Icon: MonitorIcon, label: 'follow device' },
  light: { Icon: SunIcon, label: 'light' },
  dark: { Icon: MoonIcon, label: 'dark' },
} as const

export function Header() {
  const { email, roles, logout } = useAuth()
  const { active, selected, select, hasMultiple } = useSelectedLocation()
  const { preference, cycle } = useTheme()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [panel, setPanel] = useState<'account' | 'menu' | null>(null)

  // Only users with extra pages (administrators today) get the menu. The server still enforces access.
  const isAdmin = roles.includes('Admin')
  const onDashboard = pathname === '/' || pathname === '/history'
  // The Heater tab names its heater and switches between them (spec 021); All heaters is its own page.
  const onAllHeaters = pathname === '/water-heater/all'
  const onHeater = pathname === '/water-heater' || onAllHeaters
  const heaters = heaterLocations(active)
  const heaterSwitcher = onHeater && heaters.length > 1
  const { Icon, label } = THEME[preference]

  return (
    <header className="px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setPanel('account')}
          aria-label={`Account: ${email ?? ''}`}
          className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-full border bg-card py-1 pr-4 pl-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
          >
            {initialsOf(email ?? '?')}
          </span>
          <span className="grid min-w-0 leading-tight">
            <span className="truncate text-sm font-semibold">{email}</span>
            <span className="text-xs text-muted-foreground">{ROLE_LABELS[mainRole(roles)]}</span>
          </span>
        </button>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            className="size-11 rounded-xl"
            onClick={cycle}
            aria-label={`Theme: ${label}. Tap to change`}
          >
            <Icon className="size-5" aria-hidden="true" />
          </Button>
          {isAdmin && (
            <Button
              variant="outline"
              className="size-11 rounded-xl"
              onClick={() => setPanel('menu')}
              aria-label="Open menu"
            >
              <MenuIcon className="size-5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {onDashboard && selected && (
        <div className="min-h-12 pt-3">
          {hasMultiple ? (
            // A dropdown of the active locations to switch between in place, ending with the all-locations overview.
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`${selected.name}. Switch location`}
                className="flex max-w-full min-w-0 items-center gap-1.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate text-xl font-extrabold tracking-tight">
                  {selected.name}
                </span>
                <ChevronDownIcon className="size-5 shrink-0 text-usage" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-56">
                <DropdownMenuRadioGroup value={selected.id} onValueChange={select}>
                  {active.map((location) => (
                    <DropdownMenuRadioItem
                      key={location.id}
                      value={location.id}
                      className="cursor-pointer py-2 text-base"
                    >
                      {location.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="cursor-pointer py-2 text-base"
                  onSelect={() => navigate('/locations')}
                >
                  All locations
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <p className="truncate text-xl font-extrabold tracking-tight">{selected.name}</p>
          )}
          <p className="text-sm text-muted-foreground">
            {selected.address} · price zone {selected.zone}
          </p>
        </div>
      )}

      {onHeater && (selected || onAllHeaters) && (
        <div className="min-h-12 pt-3">
          {heaterSwitcher ? (
            // Only the locations with a heater, then All heaters (spec 021). Picking a heater selects it everywhere.
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`${onAllHeaters ? 'All heaters' : selected?.name}. Switch heater`}
                className="flex max-w-full min-w-0 items-center gap-1.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate text-xl font-extrabold tracking-tight">
                  {onAllHeaters ? 'All heaters' : selected?.name}
                </span>
                <ChevronDownIcon className="size-5 shrink-0 text-usage" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-56">
                <DropdownMenuRadioGroup
                  value={onAllHeaters ? ALL_HEATERS : (selected?.id ?? '')}
                  onValueChange={(value) => {
                    if (value === ALL_HEATERS) {
                      navigate('/water-heater/all')
                      return
                    }
                    select(value)
                    if (onAllHeaters) navigate('/water-heater')
                  }}
                >
                  {heaters.map((location) => (
                    <DropdownMenuRadioItem
                      key={location.id}
                      value={location.id}
                      className="cursor-pointer py-2 text-base"
                    >
                      {location.name}
                    </DropdownMenuRadioItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuRadioItem
                    value={ALL_HEATERS}
                    className="cursor-pointer py-2 text-base"
                  >
                    All heaters
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            selected && (
              <p className="truncate text-xl font-extrabold tracking-tight">{selected.name}</p>
            )
          )}
          <p className="text-sm text-muted-foreground">
            {onAllHeaters
              ? `${heaters.length} water heaters`
              : selected?.hasWaterHeater
                ? `OSO water heater · ${selected.address}`
                : selected && `${selected.address} · price zone ${selected.zone}`}
          </p>
        </div>
      )}

      <AccountPanel
        open={panel === 'account'}
        onOpenChange={(open) => !open && setPanel(null)}
        email={email ?? ''}
        roleLabel={ROLE_LABELS[mainRole(roles)]}
        isAdmin={isAdmin}
        onSignOut={logout}
      />
      {isAdmin && (
        <MenuPanel
          open={panel === 'menu'}
          onOpenChange={(open) => !open && setPanel(null)}
          isAdmin={isAdmin}
        />
      )}
    </header>
  )
}
