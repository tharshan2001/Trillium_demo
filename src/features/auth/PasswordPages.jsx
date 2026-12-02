import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common/form'
import { api } from '@/lib/api-client'
import { applyServerErrors } from '@/lib/query'
import { AuthLayout } from './LoginPage'

const forgotSchema = z.object({
  email: z.string().trim().min(1, 'Email address is required.').email('Enter a valid email address.'),
})

export function ForgotPasswordPage() {
  const [result, setResult] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotSchema) })

  const onSubmit = async (values) => {
    try {
      setResult(await api.post('/auth/forgot-password', values))
    } catch (error) {
      if (!applyServerErrors(error, setError)) toast.error(error.message)
    }
  }

  return (
    <AuthLayout>
      <Link to="/login" className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Back to sign in
      </Link>
      <h2 className="text-2xl font-semibold tracking-tight">Reset your password</h2>
      <p className="mt-1 text-sm text-muted-foreground">Enter your work email and we'll send you a reset link.</p>
      {result ? (
        <div className="mt-6 grid gap-3">
          <div className="flex gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {result.message}
          </div>
          {result.demo_reset_link && (
            <p className="text-xs text-muted-foreground">
              Demo: email is not sent from the mock.{' '}
              <Link className="font-medium text-foreground underline" to={result.demo_reset_link}>
                Open the reset link
              </Link>
            </p>
          )}
        </div>
      ) : (
        <form className="mt-6 grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Email Address" htmlFor="email" required error={errors.email?.message}>
            <Input id="email" type="email" placeholder="name@tvi.ca" className="h-10" aria-invalid={!!errors.email} {...register('email')} />
          </Field>
          <Button type="submit" className="h-10" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />} Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[A-Z]/, 'Include an uppercase letter.')
      .regex(/\d/, 'Include a number.'),
    password_confirmation: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'Passwords do not match.' })

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token')
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetSchema) })

  const onSubmit = async (values) => {
    try {
      const res = await api.post('/auth/reset-password', { ...values, token })
      toast.success(res.message)
      navigate('/login', { replace: true })
    } catch (error) {
      if (!applyServerErrors(error, setError)) toast.error(error.message)
    }
  }

  return (
    <AuthLayout>
      <h2 className="text-2xl font-semibold tracking-tight">Choose a new password</h2>
      <p className="mt-1 text-sm text-muted-foreground">At least 8 characters, with an uppercase letter and a number.</p>
      {!token ? (
        <p className="mt-6 text-sm text-brand-700">This reset link is missing its token. Request a new link.</p>
      ) : (
        <form className="mt-6 grid gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="New password" htmlFor="password" required error={errors.password?.message}>
            <Input id="password" type="password" autoComplete="new-password" className="h-10" aria-invalid={!!errors.password} {...register('password')} />
          </Field>
          <Field label="Confirm new password" htmlFor="password_confirmation" required error={errors.password_confirmation?.message}>
            <Input
              id="password_confirmation"
              type="password"
              autoComplete="new-password"
              className="h-10"
              aria-invalid={!!errors.password_confirmation}
              {...register('password_confirmation')}
            />
          </Field>
          <Button type="submit" className="h-10" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />} Reset password
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-4 block text-center text-sm font-medium text-foreground underline">
        Back to sign in
      </Link>
    </AuthLayout>
  )
}
