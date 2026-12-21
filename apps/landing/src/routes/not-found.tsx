import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="text-base text-text-secondary">
        The requested route does not exist.
      </p>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Back to Home
      </Link>
    </section>
  )
}
