import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { authStore } from '../../lib/authStore'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { ChangeNameDialog, ChangeOwnPasswordDialog } from './AccountDialogs'

const accessToken = `h.${btoa(JSON.stringify({ nameid: 'u-1' }))}.s`

const ACCOUNT = {
  id: 'u-1',
  firstName: 'Owner',
  lastName: 'Account',
  email: 'roy@example.no',
  isActive: true,
}

function serveAccount() {
  const bodies: unknown[] = []
  server.use(
    http.get('*/api/users/u-1', () => HttpResponse.json(ACCOUNT)),
    http.put('*/api/users/u-1', async ({ request }) => {
      const body = (await request.json()) as object
      bodies.push(body)
      return HttpResponse.json({ ...ACCOUNT, ...body })
    }),
  )
  return bodies
}

describe('own account (spec 025)', () => {
  beforeEach(() =>
    authStore.setSession({
      accessToken,
      refreshToken: 'r',
      email: 'roy@example.no',
      roles: ['User', 'PowerUser'],
    }),
  )
  afterEach(() => authStore.clearSession())

  it('saves a new name, sending the stored email unchanged for a non-Admin', async () => {
    const u = userEvent.setup()
    const bodies = serveAccount()
    const onClose = vi.fn()
    renderWithQuery(<ChangeNameDialog isAdmin={false} onClose={onClose} />)

    const first = await screen.findByLabelText('First name')
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
    expect(screen.getByText('Only an administrator can change it.')).toBeInTheDocument()
    await u.clear(first)
    await u.type(first, 'Roy')
    await u.clear(screen.getByLabelText('Last name'))
    await u.type(screen.getByLabelText('Last name'), 'Sand')
    await u.click(screen.getByRole('button', { name: 'Save name' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(bodies).toEqual([
      { id: 'u-1', firstName: 'Roy', lastName: 'Sand', email: 'roy@example.no', isActive: true },
    ])
  })

  it("lets an Admin change their email, and the header's address follows", async () => {
    const u = userEvent.setup()
    const bodies = serveAccount()
    const onClose = vi.fn()
    renderWithQuery(<ChangeNameDialog isAdmin onClose={onClose} />)

    const email = await screen.findByLabelText('Email')
    await u.clear(email)
    await u.type(email, 'roy@sanddata.no')
    await u.click(screen.getByRole('button', { name: 'Save name' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(bodies).toEqual([expect.objectContaining({ email: 'roy@sanddata.no' })])
    expect(authStore.getSession()?.email).toBe('roy@sanddata.no')
  })

  it("shows the API's message when the name is refused", async () => {
    const u = userEvent.setup()
    serveAccount()
    server.use(
      http.put('*/api/users/u-1', () =>
        HttpResponse.json(
          { code: 'User.EmailAdminOnly', message: 'Only an administrator can change it' },
          { status: 400 },
        ),
      ),
    )
    renderWithQuery(<ChangeNameDialog isAdmin={false} onClose={() => {}} />)

    await screen.findByLabelText('First name')
    await u.click(screen.getByRole('button', { name: 'Save name' }))

    expect(await screen.findByText('Only an administrator can change it')).toBeInTheDocument()
  })

  it('changes the password with the current one', async () => {
    const u = userEvent.setup()
    let body: unknown
    server.use(
      http.put('*/api/users/u-1/password', async ({ request }) => {
        body = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const onClose = vi.fn()
    renderWithQuery(<ChangeOwnPasswordDialog email="roy@example.no" onClose={onClose} />)

    await u.type(screen.getByLabelText('Current password'), 'OldPassw0rd')
    await u.type(screen.getByLabelText('New password'), 'NewPassw0rd')
    await u.type(screen.getByLabelText('Repeat the new password'), 'NewPassw0rd')
    await u.click(screen.getByRole('button', { name: 'Save password' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(body).toEqual({ currentPassword: 'OldPassw0rd', newPassword: 'NewPassw0rd' })
  })
})
