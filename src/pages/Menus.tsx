import { Select, SelectOptions } from '../components/select/Select'
import { Button } from '@ui-sdk/solid/button'
import { createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js'
import { DashboardPanel, PageHeader } from '../components/dashboard/Dashboard'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu'
import { usePermission } from '../components/permission/Can'
import { useFormDraft } from '../lib/drafts'
import {
  defaultLayout,
  menuDefaults,
  menuIcons,
  sections,
  validateLayout,
  type MenuItem,
  type MenuLayout,
} from '../lib/menu'
import { useWorkspace } from '../lib/workspace'

function Action(props: { label: string; icon: string; disabled?: boolean; run: () => void }) {
  return (
    <Button
      type="button"
      title={props.label}
      aria-label={props.label}
      class="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-accent disabled:opacity-35"
      disabled={props.disabled}
      onClick={() => props.run()}
    >
      <span class={['size-4', props.icon]} aria-hidden="true" />
    </Button>
  )
}

function Order(props: {
  name: string
  index: number
  count: number
  move: (offset: number) => void
}) {
  return (
    <>
      <Action
        label={'上移' + props.name}
        icon="i-lucide-arrow-up"
        disabled={props.index <= 0}
        run={() => props.move(-1)}
      />
      <Action
        label={'下移' + props.name}
        icon="i-lucide-arrow-down"
        disabled={props.index >= props.count - 1}
        run={() => props.move(1)}
      />
    </>
  )
}

function swap<T>(values: T[], from: number, to: number) {
  const next = values.slice()
  if (from >= 0 && to >= 0 && from < next.length && to < next.length) {
    next[from] = values[to]
    next[to] = values[from]
  }
  return next
}

function IconPicker(props: { item: MenuItem; change: (icon: string) => void; disabled: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        disabled={props.disabled}
        aria-label={'选择图标：' + props.item.label}
        class="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border hover:bg-accent"
      >
        <span class={['size-4', props.item.icon]} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" class="grid grid-cols-6">
        <For each={Object.entries(menuIcons)}>
          {([icon, name]) => (
            <DropdownMenuItem
              aria-label={name}
              title={name}
              class={['justify-center', { 'bg-accent': icon === props.item.icon }]}
              onSelect={() => props.change(icon)}
            >
              <span class={['size-4', icon]} />
            </DropdownMenuItem>
          )}
        </For>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function Menus() {
  const { state, save } = useWorkspace()
  const { can } = usePermission()
  const editable = () => can('menus.edit')
  let saved = untrack(() => state().menu ?? { layout: defaultLayout(), revision: 0 })
  const [layout, setLayout] = createSignal(saved.layout)
  const groups = createMemo(() => sections(layout()))
  const options = createMemo(() =>
    groups().map((g) => ({ value: g.id, label: g.id ? g.name || '未命名分组' : '未分组' })),
  )
  const [dirty, setDirty] = createSignal(false)
  const [pending, setPending] = createSignal(false)
  const [error, setError] = createSignal('')
  const [success, setSuccess] = createSignal(false)
  const draft = useFormDraft(setDirty)

  function edit(changes: Partial<MenuLayout>) {
    if (!editable() || pending()) return
    setLayout({ ...layout(), ...changes })
    setError('')
    setSuccess(false)
    onSettled(() => draft.update())
  }
  function change(item: MenuItem, fields: Partial<MenuItem>) {
    edit({ items: layout().items.map((i) => (i.page === item.page ? { ...i, ...fields } : i)) })
  }
  function addGroup() {
    const entries = layout().groups
    let n = entries.length + 1
    while (entries.some((g) => g.name === '分组 ' + n)) n++
    edit({ groups: [...entries, { id: crypto.randomUUID(), name: '分组 ' + n }] })
  }
  function removeGroup(id: string) {
    edit({
      groups: layout().groups.filter((g) => g.id !== id),
      items: layout().items.map((i) => (i.group === id ? { ...i, group: '' } : i)),
    })
  }
  async function submit() {
    if (!editable() || pending() || !dirty()) return
    const result = validateLayout(layout())
    if (!result.layout) return setError(result.error)
    const fields = new FormData()
    fields.set('action', 'menu')
    fields.set('scope', state().actor.scope)
    fields.set('revision', String(saved.revision))
    fields.set('layout', JSON.stringify(result.layout))
    const stamp = draft.start()
    setPending(true)
    setError('')
    let ok = false
    try {
      await save(fields)
      saved = { revision: saved.revision + 1, layout: layout() }
      ok = true
      setSuccess(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败，请重试')
    } finally {
      draft.finish(ok ? stamp : undefined)
      setPending(false)
    }
  }
  return (
    <form
      ref={draft.ref}
      class="grid min-w-0 gap-4 text-sm"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <input type="hidden" name="layout" value={JSON.stringify(layout())} />
      <PageHeader title="菜单管理">
        <Show when={editable()} fallback={<span class="muted">只读</span>}>
          <div class="flex flex-wrap items-center gap-2">
            <Show when={success()}>
              <span role="status" class="muted text-xs">
                已保存
              </span>
            </Show>
            <Button
              type="button"
              class="button button-sm button-secondary"
              disabled={pending()}
              onClick={() => edit(defaultLayout())}
            >
              恢复默认
            </Button>
            <Button
              type="button"
              class="button button-sm button-secondary"
              disabled={!dirty() || pending()}
              onClick={() => edit(saved.layout)}
            >
              撤销更改
            </Button>
            <Button
              type="button"
              class="button button-sm button-secondary gap-2"
              disabled={pending() || layout().groups.length >= 20}
              onClick={addGroup}
            >
              <span class="i-lucide-folder-plus size-4" />
              新增分组
            </Button>
            <Button
              type="submit"
              class="button button-sm button-primary"
              disabled={!dirty() || pending()}
            >
              {pending() ? '保存中…' : '保存更改'}
            </Button>
          </div>
        </Show>
      </PageHeader>
      <p class="muted">
        保存后对所有账号生效。隐藏菜单会移除侧栏和搜索入口，访问权限仍由角色决定。
      </p>
      <Show when={error()}>
        <p class="field-error" role="alert">
          {error()}
        </p>
      </Show>
      <div class="grid min-w-0 items-start gap-4 lg:grid-cols-[1fr_15rem]">
        <fieldset disabled={pending() || !editable()} class="grid min-w-0 gap-4">
          <For each={groups()} keyed={(g) => g.id}>
            {(group) => {
              const index = () => layout().groups.findIndex((g) => g.id === group().id)
              return (
                <section class="panel min-w-0 px-4">
                  <header class="flex flex-wrap items-center gap-2 py-3">
                    <Show when={group().id} fallback={<h2 class="font-semibold">未分组</h2>}>
                      <span class="i-lucide-folder size-4 shrink-0" />
                      <div class="min-w-0 flex-1">
                        <input
                          class="field-control"
                          aria-label="分组名称"
                          maxlength={24}
                          value={group().name}
                          onInput={(e) => {
                            const name = e.currentTarget.value
                            edit({
                              groups: layout().groups.map((g) =>
                                g.id === group().id ? { ...g, name } : g,
                              ),
                            })
                          }}
                        />
                      </div>
                      <Show when={editable()}>
                        <div class="flex">
                          <Order
                            name={group().name}
                            index={index()}
                            count={layout().groups.length}
                            move={(offset) =>
                              edit({ groups: swap(layout().groups, index(), index() + offset) })
                            }
                          />
                          <Action
                            label={'删除' + group().name + '并移回未分组'}
                            icon="i-lucide-trash-2"
                            run={() => removeGroup(group().id)}
                          />
                        </div>
                      </Show>
                    </Show>
                    <span class="muted text-xs tabular-nums">{group().items.length} 项</span>
                  </header>
                  <For
                    each={group().items}
                    keyed={(i) => i.page}
                    fallback={
                      <p class="muted border-t border-border py-4 text-sm">
                        暂无菜单，可从其他菜单的分组列表移入。
                      </p>
                    }
                  >
                    {(item) => {
                      const position = () => group().items.indexOf(item())
                      const title = () => menuDefaults[item().page][0]
                      return (
                        <div class="flex flex-wrap items-center gap-2 border-t border-border py-2">
                          <div
                            class={[
                              'flex min-w-0 flex-1 basis-44 items-center gap-2',
                              { 'opacity-60': !item().visible },
                            ]}
                          >
                            <IconPicker
                              item={item()}
                              disabled={!editable() || pending()}
                              change={(icon) => change(item(), { icon })}
                            />
                            <input
                              class="field-control min-w-0"
                              maxlength={24}
                              aria-label={title() + '菜单名称'}
                              title={'对应页面：' + title()}
                              value={item().label}
                              onInput={(e) => change(item(), { label: e.currentTarget.value })}
                            />
                          </div>
                          <div class="flex min-w-0 flex-1 basis-56 items-center gap-2">
                            <div class="min-w-0 flex-1">
                              <Select
                                items={options()}
                                value={item().group}
                                disabled={!editable() || pending()}
                                onValueChange={(value) => {
                                  if (value !== null) change(item(), { group: value })
                                }}
                              >
                                <SelectOptions items={options()} label={title() + '所属分组'} />
                              </Select>
                            </div>
                            <Show
                              when={editable()}
                              fallback={
                                <span class="muted shrink-0">
                                  {item().visible ? '显示' : '隐藏'}
                                </span>
                              }
                            >
                              <div class="flex">
                                <Order
                                  name={item().label}
                                  index={position()}
                                  count={group().items.length}
                                  move={(offset) => {
                                    const items = layout().items
                                    edit({
                                      items: swap(
                                        items,
                                        items.indexOf(item()),
                                        items.indexOf(group().items[position() + offset]),
                                      ),
                                    })
                                  }}
                                />
                                <Action
                                  label={
                                    item().page === 'menus'
                                      ? '菜单管理入口必须保留'
                                      : (item().visible ? '隐藏' : '显示') + item().label
                                  }
                                  icon={item().visible ? 'i-lucide-eye' : 'i-lucide-eye-off'}
                                  disabled={item().page === 'menus'}
                                  run={() => change(item(), { visible: !item().visible })}
                                />
                              </div>
                            </Show>
                          </div>
                        </div>
                      )
                    }}
                  </For>
                </section>
              )
            }}
          </For>
        </fieldset>
        <DashboardPanel title="侧栏预览">
          <div class="grid gap-3 px-4 pb-4">
            <For each={groups().filter((g) => g.items.some((i) => i.visible))} keyed={(g) => g.id}>
              {(group) => (
                <div class="grid min-w-0 gap-1">
                  <Show when={group().name}>
                    <h3 class="muted truncate px-2 text-xs font-medium">{group().name}</h3>
                  </Show>
                  <For each={group().items.filter((i) => i.visible)} keyed={(i) => i.page}>
                    {(item) => (
                      <div class="flex h-8 items-center gap-2 px-2">
                        <span class={['size-4 shrink-0', item().icon]} />
                        <span class="truncate">{item().label}</span>
                      </div>
                    )}
                  </For>
                </div>
              )}
            </For>
            <p class="muted border-t border-border pt-3 text-xs">预览展示全部权限下的可见菜单。</p>
          </div>
        </DashboardPanel>
      </div>
    </form>
  )
}
