import { getDb, nowIso } from '../db'
import { fail, readBody, requireUser, route, validationError } from '../http'
import { addAudit, publicUser } from '../services'

export const authHandlers = [
  route.post('/auth/login', async ({ request }) => {
    const { email = '', password = '' } = await readBody(request)
    const errors = {}
    if (!email.trim()) errors.email = 'Email address is required.'
    if (!password) errors.password = 'Password is required.'
    if (Object.keys(errors).length) validationError(errors)

    const user = getDb().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    if (!user || user.password !== password) fail(422, 'The email or password you entered is incorrect.')
    if (!user.is_active) fail(403, 'This account is deactivated. Contact your administrator.')

    addAudit('user', user.user_id, 'login', { by: user.user_id })
    return { token: `demo.${user.user_id}.${Date.now().toString(36)}`, user: publicUser(user) }
  }),

  route.post('/auth/logout', ({ request }) => {
    const user = requireUser(request)
    addAudit('user', user.user_id, 'logout', { by: user.user_id })
    return { ok: true }
  }),

  route.get('/auth/me', ({ request }) => ({ user: publicUser(requireUser(request)) })),

  route.post('/auth/forgot-password', async ({ request }) => {
    const { email = '' } = await readBody(request)
    if (!email.trim()) validationError({ email: 'Email address is required.' })
    const user = getDb().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    // Always answer the same way so the endpoint does not reveal which emails exist.
    let reset_token = null
    if (user) {
      reset_token = `reset-${user.user_id}-${Date.now().toString(36)}`
      getDb().password_resets.push({ token: reset_token, user_id: user.user_id, created_at: nowIso(), used: false })
    }
    return {
      message: 'If an account exists for this email, a reset link has been sent.',
      // Demo only: a real backend emails this link instead of returning it.
      demo_reset_link: reset_token ? `/reset-password?token=${reset_token}` : null,
    }
  }),

  route.post('/auth/reset-password', async ({ request }) => {
    const { token, password = '', password_confirmation = '' } = await readBody(request)
    const reset = getDb().password_resets.find((r) => r.token === token && !r.used)
    if (!reset) fail(422, 'This reset link is invalid or has already been used.')
    const errors = {}
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      errors.password = 'Use at least 8 characters, including an uppercase letter and a number.'
    }
    if (password !== password_confirmation) errors.password_confirmation = 'Passwords do not match.'
    if (Object.keys(errors).length) validationError(errors)
    const user = getDb().users.find((u) => u.user_id === reset.user_id)
    user.password = password
    reset.used = true
    addAudit('user', user.user_id, 'password_reset', { by: user.user_id })
    return { message: 'Your password has been reset. You can now sign in.' }
  }),
]
