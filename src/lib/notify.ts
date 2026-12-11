import { toast } from 'sonner'
import { i18n } from '@/i18n'
import { errorMessage } from '@/lib/api'
import { classifyError, errorReference } from '@/lib/errors'

/**
 * Toast for a failed write. Title says what kind of failure it was; the description is the specific
 * message and, for server faults, the reference support needs. A 401 shows nothing here: the session
 * has ended and the "session expired" notice plus the redirect to sign-in already say so.
 * Toasts are keyed by kind+message, so a burst of identical failures shows once.
 */
export function notifyError(err: unknown) {
  const { t } = i18n()
  const kind = classifyError(err)
  if (kind === 'unauthorized') return
  const message = errorMessage(err)
  const reference = kind === 'server' || kind === 'unknown' ? errorReference(err) : null
  const description = [message !== t.state[kind].title ? message : null, reference && `${t.state.reference}: ${reference}`]
    .filter(Boolean)
    .join(' · ')
  toast.error(t.state[kind].title, {
    id: `error:${kind}:${message}`,
    description: description || undefined,
  })
}
