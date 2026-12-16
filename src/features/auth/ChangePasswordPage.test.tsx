import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { authStore } from '../../lib/authStore'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { ChangePasswordPage } from './ChangePasswordPage'

const accessToken = `h.${btoa(JSON.stringify({ nameid: 'u-1' }))}.s`

async function fill(current: string, next: string, repeat = next) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Current password'), current)
  await user.type(screen.getByLabelText('New password'), next)
  await user.type(screen.getByLabelText('Repeat the new password'), repeat)
  await user.click(screen.getByRole('button', { name: 'Save password' }))
}

describe('ChangePasswordPage', () => {
  beforeEach(() =>
    authStore.setSession({
      accessToken,
      refreshToken: 'r',
      email: 'kari@example.no',
      roles: ['User'],
      mustChangePassword: true,
    }),
  )
  afterEach(() => authStore.clearSession())

  it("sends the current and new password to the user's own password route and clears the mark", async () => {
    let sent: { url: string; body: unknown } | null = null
    server.use(
      http.put('*/api/users/:id/password', async ({ request }) => {
        sent = { url: new URL(request.url).pathname, body: await request.json() }
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderWithQuery(<ChangePasswordPage />, { roles: ['User'] })

    await fill('FromAdmin123', 'MyOwnPass456')

    await waitFor(() => expect(authStore.getSession()?.mustChangePassword).toBe(false))
    expect(sent).toEqual({
      url: '/api/users/u-1/password',
      body: { currentPassword: 'FromAdmin123', newPassword: 'MyOwnPass456' },
    })
  })

  it('checks the new password before sending it', async () => {
    renderWithQuery(<ChangePasswordPage />, { roles: ['User'] })

    await fill('FromAdmin123', 'FromAdmin123')
    expect(
      await screen.findByText('The new password must be different from the current one'),
    ).toBeInTheDocument()
  })

  it('asks for the same new password twice', async () => {
    renderWithQuery(<ChangePasswordPage />, { roles: ['User'] })

    await fill('FromAdmin123', 'MyOwnPass456', 'MyOwnPass457')

    expect(await screen.findByText('The passwords do not match')).toBeInTheDocument()
    expect(authStore.getSession()?.mustChangePassword).toBe(true)
  })

  it("shows the API's message and keeps the mark when the change is refused", async () => {
    server.use(
      http.put('*/api/users/:id/password', () =>
        HttpResponse.json(
          { errors: { generalErrors: ['Current password is incorrect'] } },
          { status: 400 },
        ),
      ),
    )
    renderWithQuery(<ChangePasswordPage />, { roles: ['User'] })

    await fill('Wrong123456', 'MyOwnPass456')

    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument()
    expect(authStore.getSession()?.mustChangePassword).toBe(true)
  })
})
