import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

/** Label + control + error/help text. Pass the control as children. */
export function Field({ label, htmlFor, required, error, help, className, children }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      {label && (
        <Label htmlFor={htmlFor} className="text-xs font-semibold text-foreground">
          {label}
          {required && <span className="text-brand-500">*</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        help && <p className="text-xs text-muted-foreground">{help}</p>
      )}
    </div>
  )
}

export function CharCounterTextarea({ value = '', maxLength, className, ...props }) {
  return (
    <div className="grid gap-1">
      <Textarea value={value ?? ''} maxLength={maxLength} className={cn('min-h-20 resize-y', className)} {...props} />
      <span className="text-right text-[11px] text-muted-foreground">
        {(value ?? '').length.toLocaleString()} / {maxLength.toLocaleString()}
      </span>
    </div>
  )
}

/** Native select styled like shadcn inputs – reliable inside dialogs and forms. */
export function NativeSelect({ className, children, invalid, ...props }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={cn(
        'h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors',
        'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70',
        'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}
