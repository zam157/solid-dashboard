import { buttonVariants } from '../button/Button'
import { Button } from '@ui-sdk/solid/button'
import { createSignal, For, Show } from 'solid-js'
import { can, canChangeStatus, type Member } from '../../lib/access'
import { useWorkspace } from '../../lib/workspace'
import { ManageDialog } from '../account-form/AccountForm'
import type { Selection } from '../data-table/DataTable'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../dropdown-menu/DropdownMenu'

export default function MemberActions(props: { selection: Selection<Member> }) {
  const { state } = useWorkspace()
  const [busy, setBusy] = createSignal(false)
  const [error, setError] = createSignal('')
  const actor = () => state().actor
  const selected = () => props.selection.rows
  const targets = (disable: boolean) =>
    selected().filter((row) => canChangeStatus(actor(), row, disable) && row.disabled !== disable)
  async function download(range: 'selected' | 'filtered') {
    if (busy() || props.selection.disabled) return
    setBusy(true)
    setError('')
    const fields = new FormData()
    fields.set('scope', actor().scope)
    fields.set('range', range)
    for (const [key, value] of Object.entries(props.selection.query)) fields.set(key, String(value))
    if (range === 'selected') for (const row of selected()) fields.append('memberId', row.id)
    try {
      const response = await fetch('/api/export', { method: 'POST', body: fields })
      if (response.status === 401 || response.status === 409) {
        document.body.hidden = true
        location.reload()
        return
      }
      if (!response.ok) throw new Error((await response.json()).error || '导出失败，请重试')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = range === 'selected' ? '选中成员.csv' : '筛选成员.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出失败，请重试')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Show when={can(actor(), 'users.export') && state().flags?.['users.export'] !== false}>
        <DropdownMenu>
          <DropdownMenuTrigger
            class={buttonVariants({ variant: 'outline', size: 'sm', class: 'gap-1.5' })}
            disabled={props.selection.disabled || busy() || !props.selection.total}
          >
            <span class="i-lucide-download size-4" aria-hidden="true" />
            {busy() ? '导出中…' : '导出'}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              disabled={!selected().length}
              onSelect={() => {
                void download('selected')
              }}
            >
              导出选中（{selected().length}）
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                void download('filtered')
              }}
            >
              导出全部筛选结果（{props.selection.total}）
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Show>
      <Show when={error()}>
        <p role="alert" class="field-error">
          {error()}
        </p>
      </Show>
      <Show when={selected().length > 0}>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <Button
            class="muted inline-flex items-center gap-1"
            aria-label="清空选择"
            onClick={() => props.selection.clear()}
          >
            已选 {selected().length} 项<span class="i-lucide-x size-3.5" aria-hidden="true" />
          </Button>
          <Show
            when={
              (can(actor(), 'users.enable') || can(actor(), 'users.disable')) &&
              !props.selection.disabled
            }
          >
            <For each={[false, true]}>
              {(disable) => {
                const rows = () => targets(disable)
                const verb = disable ? '停用' : '启用'
                return (
                  <Show when={rows().length}>
                    <ManageDialog
                      action={disable ? 'bulkDisable' : 'bulkEnable'}
                      secondary
                      trigger={'批量' + verb + '（' + rows().length + '）'}
                      title={'确认' + verb + ' ' + rows().length + ' 名成员？'}
                      description={
                        disable
                          ? '停用后将撤销以下成员的所有登录会话。'
                          : '以下成员将恢复登录权限。'
                      }
                      label={'确认' + verb}
                      onSaved={() => props.selection.clear()}
                    >
                      <ul class="max-h-52 overflow-y-auto text-sm">
                        <For each={rows()}>
                          {(row) => (
                            <li class="break-words py-1">
                              {row.name} <span class="muted">{row.email}</span>
                              <input type="hidden" name="memberId" value={row.id} />
                            </li>
                          )}
                        </For>
                      </ul>
                    </ManageDialog>
                  </Show>
                )
              }}
            </For>
            <Show
              when={selected().some(
                (row) =>
                  row.id === actor().id || (row.roleId === 'admin' && actor().role.id !== 'admin'),
              )}
            >
              <span class="muted text-xs">批量启停跳过本人及受保护账号</span>
            </Show>
          </Show>
        </div>
      </Show>
    </>
  )
}
