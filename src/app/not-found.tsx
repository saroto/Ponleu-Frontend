import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="grid min-h-svh place-items-center px-4 text-center">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Page not found.</p>
        <Link href="/dashboard" className="text-sm underline underline-offset-2">
          Go to the dashboard
        </Link>
      </div>
    </div>
  )
}
