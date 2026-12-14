import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  action?: ReactNode
}

export function PageHeader({ title, action }: PageHeaderProps) {
  return (
    <header className="flex h-auto min-h-9.75 flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl sm:text-[29px] font-semibold leading-[140%] text-foreground">
        {title}
      </h1>
      {action ? <div className="flex items-center gap-2.5">{action}</div> : null}
    </header>
  )
}
