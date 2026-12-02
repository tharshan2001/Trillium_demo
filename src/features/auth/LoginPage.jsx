import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common/form'
import { Logo } from '@/components/common/layout'
import { applyServerErrors } from '@/lib/query'
import { useAuth } from './AuthProvider'

const schema = z.object({
  email: z.string().trim().min(1, 'Email address is required.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

const DEMO_ACCOUNTS = [
  ['sarah.kim@tvi.ca', 'Team Member'],
  ['michelle.tran@tvi.ca', 'Team Manager'],
  ['farah.haddad@tvi.ca', 'Management Operator'],
  ['jason.lee@tvi.ca', 'LMS Manager'],
]

export function AuthLayout({ children }) {
  return (
    <div data-surface="dark" className="relative flex min-h-dvh items-center overflow-hidden bg-ink-950 px-6 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -left-40 size-[36rem] rounded-full bg-brand-600/25 blur-3xl"
      />
      <div className="relative mx-auto grid w-full max-w-5xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div className="text-white">
          <Logo inverted subtitle="TVI Team Portal" />
          <h1 className="mt-10 max-w-md text-4xl leading-[1.1] font-semibold tracking-tight">
            Every lead, every follow-up, <span className="text-brand-500">one place.</span>
          </h1>
          <p className="mt-4 max-w-md text-base text-white/70">
            Admissions, follow-ups and documents for the Trillium Vocational Institute team, from first inquiry to the first day of class.
          </p>
        </div>
        <div className="w-full max-w-md justify-self-center rounded-2xl bg-white p-8 text-foreground lg:justify-self-end" data-surface="light">
          {children}
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  if (user) return <Navigate to="/dashboard" replace />

  const onSubmit = async ({ email, password }) => {
    setFormError(null)
    try {
      await login(email, password)
      navigate(location.state?.from?.pathname ?? '/dashboard', { replace: true })
    } catch (error) {
      if (!applyServerErrors(error, setError) || error.message) setFormError(error.message)
    }
  }

  return (
    <AuthLayout>
      <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to your TVI Team Portal</p>
      <form className="mt-6 grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && (
          <div role="alert" className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
            {formError}
          </div>
        )}
        <Field label="Email Address" htmlFor="email" required error={errors.email?.message}>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="email" type="email" autoComplete="username" placeholder="name@tvi.ca" className="h-10 pl-9" aria-invalid={!!errors.email} {...register('email')} />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" required error={errors.password?.message}>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="h-10 px-9"
              aria-invalid={!!errors.password}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" className="h-10 text-sm" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />} Sign in
        </Button>
        <Link to="/forgot-password" className="text-center text-sm font-medium text-foreground underline underline-offset-2">
          Forgot your password?
        </Link>
      </form>

      <div className="mt-6 rounded-lg border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
        <p className="mb-1.5 font-semibold text-foreground">Demo accounts (password: Trillium@2026)</p>
        <ul className="grid gap-1">
          {DEMO_ACCOUNTS.map(([email, role]) => (
            <li key={email}>
              <button
                type="button"
                className="rounded-sm text-left hover:text-foreground hover:underline"
                onClick={() => {
                  setValue('email', email)
                  setValue('password', 'Trillium@2026')
                }}
              >
                <span className="font-medium text-foreground">{role}</span> – {email}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </AuthLayout>
  )
}
