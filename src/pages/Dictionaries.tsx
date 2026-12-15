import { createSignal, For, Show } from 'solid-js'
import { CheckField, ManageDialog, TextField } from '../components/account-form/AccountForm'
import { Can } from '../components/permission/Can'
import { DashboardPanel } from '../components/dashboard/Dashboard'
import SystemPage from '../components/system/SystemPage'
import type { Catalog, Dictionary, Option } from '../lib/system'
import { useRead } from '../lib/workspace'

function DictionaryEditor(props: { type?: Dictionary; item?: Option; code?: string }) {
  const editing = () => props.type || props.item
  const title = () => (editing() ? '编辑' : '新增') + (props.code ? '选项' : '字典')
  return (
    <Can permission="dictionaries.edit">
      <ManageDialog
        action={props.code ? 'option' : 'dictionary'}
        trigger={editing() ? '编辑' : title()}
        secondary={!!editing()}
        title={title()}
        label="保存"
        id={props.item?.id ?? props.type?.code}
        description={
          props.code
            ? '选项值保存后不可更改。排序数字越小越靠前。'
            : '编码以小写字母开头，可包含数字和下划线，保存后不可更改。'
        }
      >
        <Show
          when={props.code}
          fallback={
            <>
              <TextField name="name" label="字典名称" max={40} value={props.type?.name} />
              <Show
                when={props.type}
                fallback={<TextField name="code" label="字典编码" max={48} />}
              >
                <input type="hidden" name="code" value={props.type?.code} />
              </Show>
            </>
          }
        >
          <input type="hidden" name="dictionary" value={props.code} />
          <TextField name="label" label="显示名称" max={40} value={props.item?.label} />
          <Show when={props.item} fallback={<TextField name="value" label="选项值" max={64} />}>
            <input type="hidden" name="value" value={props.item?.value} />
          </Show>
          <TextField
            name="position"
            label="排序"
            max={5}
            value={String(props.item?.position ?? 0)}
          />
        </Show>
        <CheckField
          name="enabled"
          label="启用"
          checked={props.item?.enabled ?? props.type?.enabled ?? true}
        />
      </ManageDialog>
    </Can>
  )
}

function Remove(props: { id: string; name: string; item?: boolean }) {
  return (
    <Can permission="dictionaries.delete">
      <ManageDialog
        action={props.item ? 'deleteOption' : 'deleteDictionary'}
        id={props.id}
        title={'删除' + (props.item ? '选项' : '字典')}
        description={'确认删除「' + props.name + '」？此操作无法撤销。'}
        trigger="删除"
        secondary
        label="确认删除"
      />
    </Can>
  )
}

export default function Dictionaries() {
  const resource = useRead<Catalog>(
    () => '/api/dictionaries',
    (snapshot) => snapshot.initial?.dictionaries,
  )
  const [selected, select] = createSignal('')
  const types = () => resource.data()?.types ?? []
  const current = () => types().find((t) => t.code === selected()) ?? types()[0]
  const items = () => resource.data()?.items.filter((i) => i.dictionary === current()?.code) ?? []
  return (
    <SystemPage title="字典管理" resource={resource} actions={<DictionaryEditor />}>
      <div class="grid items-start gap-4 md:grid-cols-[minmax(14rem,1fr)_2fr]">
        <DashboardPanel title="字典类型">
          <div class="grid gap-1 p-2">
            <For each={types()} keyed={(t) => t.code}>
              {(type) => (
                <button
                  class="grid min-w-0 gap-1 rounded-md px-3 py-2 text-left hover:bg-accent aria-pressed:bg-accent"
                  aria-pressed={type().code === current()?.code ? 'true' : 'false'}
                  onClick={() => select(type().code)}
                >
                  <span class="break-all font-medium">
                    {type().name}
                    {!type().enabled ? ' · 已停用' : ''}
                  </span>
                  <code class="muted break-all text-xs">{type().code}</code>
                </button>
              )}
            </For>
          </div>
        </DashboardPanel>
        <Show when={current()}>
          {(type) => (
            <DashboardPanel
              title={type().name}
              actions={
                <div class="flex flex-wrap gap-2">
                  <DictionaryEditor type={type()} />
                  <Show when={!items().length && type().code !== 'notice_type'}>
                    <Remove id={type().code} name={type().name} />
                  </Show>
                  <DictionaryEditor code={type().code} />
                </div>
              }
            >
              <div class="grid px-5 pb-2">
                <Show when={!type().enabled}>
                  <p class="muted py-2">字典已停用，业务页面不会显示以下选项。</p>
                </Show>
                <For
                  each={items()}
                  keyed={(i) => i.id}
                  fallback={<p class="muted py-5">暂无选项</p>}
                >
                  {(item) => (
                    <div class="flex flex-wrap items-center gap-3 border-t border-border py-3">
                      <span class="muted text-xs tabular-nums">排序 {item().position}</span>
                      <div class="min-w-0 flex-1 break-all">
                        <p class="font-medium">{item().label}</p>
                        <code class="muted text-xs">{item().value}</code>
                      </div>
                      <span class="muted text-xs">{item().enabled ? '启用' : '停用'}</span>
                      <div class="flex gap-2">
                        <DictionaryEditor code={type().code} item={item()} />
                        <Remove id={item().id} name={item().label} item />
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </DashboardPanel>
          )}
        </Show>
      </div>
    </SystemPage>
  )
}
