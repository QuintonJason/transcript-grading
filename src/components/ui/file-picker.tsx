import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * A file input that looks like its children. The input is visually hidden, not
 * `display: none`, so Tab reaches it and Enter or Space opens the file dialog.
 * Give it the same corners as the children so the focus ring fits.
 */
export function FilePicker({
  className,
  children,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label
      className={cn(
        'relative cursor-pointer rounded-md ring-offset-background has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2',
        className
      )}
    >
      <input type="file" className="sr-only" {...props} />
      {children}
    </label>
  )
}
