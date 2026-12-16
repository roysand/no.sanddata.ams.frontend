import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { CreateUserDialog } from './CreateUserDialog'

function serveCreate() {
  const bodies: unknown[] = []
  server.use(
    http.post('*/api/users', async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json({ id: 'u9' }, { status: 201 })
    }),
  )
  return bodies
}

async function fillIn(u: ReturnType<typeof userEvent.setup>) {
  await u.type(screen.getByLabelText('First name'), 'Kari')
  await u.type(screen.getByLabelText('Last name'), 'Nordmann')
  await u.type(screen.getByLabelText('Email'), 'kari@example.no')
  await u.type(screen.getByLabelText('Initial password'), 'Passw0rd12')
}

describe('CreateUserDialog (spec 025)', () => {
  it('creates a User unless another role is chosen', async () => {
    const u = userEvent.setup()
    const bodies = serveCreate()
    renderWithQuery(<CreateUserDialog onClose={() => {}} />)

    expect(screen.getByRole('radio', { name: /^User/ })).toBeChecked()
    await fillIn(u)
    await u.click(screen.getByRole('button', { name: 'Create user' }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ email: 'kari@example.no', role: 'User' })
  })

  it('creates a power user when that is chosen', async () => {
    const u = userEvent.setup()
    const bodies = serveCreate()
    renderWithQuery(<CreateUserDialog onClose={() => {}} />)

    await fillIn(u)
    await u.click(screen.getByRole('radio', { name: /^Power user/ }))
    await u.click(screen.getByRole('button', { name: 'Create user' }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ role: 'PowerUser' })
  })
})
