import type { JSX } from '@solidjs/web'
import { createUniqueId, type ParentProps } from 'solid-js'

export function PageHeader(props: ParentProps<{ title: string }>) {
  return (
    <header class="page-heading flex flex-wrap items-center justify-between gap-3">
      <h1>{props.title}</h1>
      {props.children}
    </header>
  )
}

export function DashboardPanel(
  props: ParentProps<{ title: string; id?: string; actions?: JSX.Element }>,
) {
  const headingId = createUniqueId()
  return (
    <section class="panel min-w-0" aria-labelledby={props.id ?? headingId}>
      <header class="panel-heading">
        <h2 id={props.id ?? headingId}>{props.title}</h2>
        {props.actions}
      </header>
      {props.children}
    </section>
  )
}

export function StatCard(
  props: ParentProps<{ label: string; value: string | number; icon: string }>,
) {
  return (
    <article class="panel stat-card flex min-w-0 flex-col gap-1.5">
      <header class="muted flex items-center justify-between gap-1 text-sm">
        <h2>{props.label}</h2>
        <span class={['size-4 shrink-0', props.icon]} aria-hidden="true" />
      </header>
      <p class="metric-value">{props.value}</p>
      <div class="muted flex min-h-5 items-center gap-2 text-xs">{props.children}</div>
    </article>
  )
}
