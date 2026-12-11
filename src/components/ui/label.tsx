import * as React from "react"
import { cn } from "cn"

/**
 * `required` adds a red asterisk. Pass `requiredText` (the translated word "required") so screen
 * readers hear it; the input itself should still carry `required`.
 */
function Label({
  className,
  children,
  required,
  requiredText = "required",
  ...props
}: React.ComponentProps<"label"> & { required?: boolean; requiredText?: string }) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {required ? (
        <span>
          {children}
          <span aria-hidden="true" className="ms-0.5 text-destructive">*</span>
          <span className="sr-only"> ({requiredText})</span>
        </span>
      ) : (
        children
      )}
    </label>
  )
}

export { Label }
