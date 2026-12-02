import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { BarChart3, CalendarDays, Eye, EyeOff, Handshake, Loader2, Lock, Mail, Users } from 'lucide-react'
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

const FEATURES = [
  { icon: Users, label: ['Lead &', 'Admissions'] },
  { icon: CalendarDays, label: ['Scheduling', '& Calendar'] },
  { icon: Handshake, label: ['Partners &', 'Placements'] },
  { icon: BarChart3, label: ['Reporting', '& Insights'] },
]

const DEMO_ACCOUNTS = [
  ['sarah.kim@tvi.ca', 'Team Member'],
  ['michelle.tran@tvi.ca', 'Team Manager'],
  ['farah.haddad@tvi.ca', 'Management Operator'],
  ['jason.lee@tvi.ca', 'LMS Manager'],
]

export function AuthLayout({ children }) {
  return (
    <div className="flex min-h-dvh items-center bg-[radial-gradient(120%_120%_at_70%_20%,#a8454b_0%,#9a3c43_40%,#7f2a33_100%)] px-6 py-10">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="text-white">
          <Logo inverted subtitle="TVI Team Portal" />
          <h1 className="mt-8 max-w-lg text-3xl leading-tight font-bold">Manage Admissions, Students, Partners and Placements</h1>
          <p className="mt-3 max-w-lg text-sm text-white/80">
            A unified portal for the TVI team to track leads, manage admissions, coordinate schedules, and drive student success.
          </p>
          <ul className="mt-8 hidden max-w-lg grid-cols-4 divide-x divide-white/20 sm:grid">
            {FEATURES.map(({ icon: Icon, label }) => (
              <li key={label[0]} className="flex flex-col items-center gap-2 px-2 text-center text-xs text-white/90">
                <span className="flex size-11 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="size-5" />
                </span>
                <span>
                  {label[0]}
                  <br />
                  {label[1]}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="w-full max-w-md justify-self-center rounded-2xl bg-white p-7 shadow-2xl lg:justify-self-end">{children}</div>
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
      <h2 className="text-2xl font-bold">Welcome back</h2>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to your TVI Team Portal</p>
      <form className="mt-6 grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && (
          <div role="alert" className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-700">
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
        <Button type="submit" className="h-10 bg-brand-700 text-sm hover:bg-brand-800" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />} Sign In
        </Button>
        <Link to="/forgot-password" className="text-center text-xs font-semibold text-brand-600 underline underline-offset-2">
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
                className="hover:text-brand-600"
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
