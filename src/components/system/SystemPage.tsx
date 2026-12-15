import { buttonVariants } from '../button/Button'
import { Show, type ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { PageHeader } from '../dashboard/Dashboard'
import type { useRead } from '../../lib/workspace'

export default function SystemPage(
  props: ParentProps<{
    title: string
    resource: ReturnType<typeof useRead<unknown>>
    actions?: JSX.Element
  }>,
) {
  return (
    <div class="grid min-w-0 gap-4 text-sm">
      <PageHeader title={props.title}>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class={buttonVariants({ variant: 'outline', size: 'sm' })}
            disabled={props.resource.pending()}
            onClick={() => props.resource.retry()}
            aria-label={'刷新' + props.title}
          >
            <span class="i-lucide-refresh-cw size-4" aria-hidden="true" />
          </button>
          {props.actions}
        </div>
      </PageHeader>
      <Show when={props.resource.failed()}>
        <p role="alert" class="field-error">
          读取失败，请刷新重试。
        </p>
      </Show>
      <Show
        when={props.resource.data()}
        fallback={
          <Show when={!props.resource.failed()}>
            <p role="status" class="muted">
              加载中…
            </p>
          </Show>
        }
      >
        {props.children}
      </Show>
    </div>
  )
}

export function displayTime(time: number) {
  return new Date(time).toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
}
