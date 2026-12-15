import { Button } from '../button/Button'
import { Button as PrimitiveButton } from '@ui-sdk/solid/button'
import { Input } from '../input/Input'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/solid/segmented-control'
import { For, Show, createEffect, createSignal, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { defaults, type Page, type Tables, type TableName } from '../../lib/tables'
import { createViews } from './views'
import TableCheck from '../Checkbox'
import ViewSettings from './ViewSettings'
import './table.css'
import { useRead, useWorkspace } from '../../lib/workspace'

interface TableQuery {
  sort: string
  direction: string
  page: number
  filter: string
  q: string
}

export interface Selection<T> {
  rows: T[]
  total: number
  query: TableQuery
  disabled: boolean
  clear: () => void
}

function rowLabel(row: Tables[TableName]) {
  return 'name' in row ? row.name : String(row.id)
}

interface Column<T> {
  id?: string
  label: string
  sort?: string
  cell: (row: T) => JSX.Element
}

export default function DataTable<K extends TableName>(props: {
  table: K
  label: string
  placeholder: string
  filters: Record<string, string>
  columns: Column<Tables[K]>[]
  selection?: (selection: Selection<Tables[K]>) => JSX.Element
  children?: JSX.Element
}) {
  const { state } = useWorkspace()
  const columns = createMemo(() =>
    props.columns.map((column) => ({ ...column, id: column.id ?? column.sort ?? column.label })),
  )
  const view = createViews(
    () => 'dashboard:table:v1:' + state().actor.id + ':' + props.table,
    () => columns().map((col) => col.id),
  )
  const visible = createMemo(() =>
    columns().filter((col) => !view.layout().hidden.includes(col.id)),
  )
  const minWidth = createMemo(() => {
    const widths = view.layout().widths
    if (!visible().some((col) => widths[col.id])) return undefined
    const total = visible().reduce(
      (sum, col) => sum + (widths[col.id] ?? 144),
      props.selection ? 48 : 0,
    )
    return total + 'px'
  })
  const span = () => visible().length + (props.selection ? 1 : 0)
  const [search, setSearch] = createSignal('')
  const [query, setQuery] = createSignal<TableQuery>(() => ({
    ...defaults[props.table],
    q: '',
    filter: 'all',
    page: 1,
  }))
  const url = () =>
    '/api/' + props.table + '?' + new URLSearchParams({ ...query(), page: String(query().page) })
  const { data, pending, failed, retry } = useRead<Page<Tables[K]>>(
    url,
    (state) => state.initial?.[props.table] as Page<Tables[K]> | undefined,
  )
  const [checked, setChecked] = createSignal<Set<Tables[K]['id']>>(() => {
    data()
    return new Set<Tables[K]['id']>()
  })
  const clear = () => setChecked(new Set<Tables[K]['id']>())
  const locked = () => pending() || failed() || search().trim() !== query().q
  const rows = () => data()?.rows ?? []
  const selection: Selection<Tables[K]> = {
    get rows() {
      return rows().filter((row) => checked().has(row.id))
    },
    get total() {
      return data()?.total ?? 0
    },
    get disabled() {
      return locked()
    },
    get query() {
      return query()
    },
    clear,
  }
  const pages = () => Math.max(1, Math.ceil((data()?.total ?? 0) / (data()?.size ?? 10)))
  const current = () => data()?.page ?? 1
  function change(fields: Partial<TableQuery>) {
    clear()
    setQuery((previous) => ({ ...previous, page: 1, ...fields }))
  }
  createEffect(
    () => search().trim(),
    (q) => {
      if (q === query().q) return
      const timer = setTimeout(() => change({ q }), 200)
      return () => clearTimeout(timer)
    },
  )
  function sortBy(sort: string) {
    const descending = query().sort === sort && query().direction === 'asc'
    change({ sort, direction: descending ? 'desc' : 'asc' })
  }
  return (
    <section class="grid min-w-0 gap-3" aria-label={props.label}>
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative flex w-full max-w-xs items-center">
          <span aria-hidden="true" class="muted i-lucide-search absolute left-3 size-4" />
          <Input
            type="search"
            value={search()}
            maxlength={120}
            onValueChange={(value) => setSearch(value)}
            placeholder={props.placeholder}
            aria-label={'搜索' + props.label}
          />
        </div>
        <SegmentedControl
          class="period-picker inline-flex rounded-md border border-input"
          aria-label={'筛选' + props.label}
          value={query().filter}
          onValueChange={(value) => {
            if (value) change({ filter: value })
          }}
        >
          <For each={Object.keys(props.filters)}>
            {(key) => (
              <SegmentedControlItem class="text-sm" value={key}>
                {props.filters[key]}
              </SegmentedControlItem>
            )}
          </For>
        </SegmentedControl>
        <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
          {props.selection?.(selection)}
          <ViewSettings view={view} columns={columns()} />
          <Button
            variant="outline"
            size="sm"
            onClick={retry}
            disabled={pending()}
            aria-label="刷新列表"
          >
            <span
              class={['i-lucide-refresh-cw size-4', { 'animate-spin': pending() }]}
              aria-hidden="true"
            />
          </Button>
          {props.children}
        </div>
      </div>
      <div class="min-w-0 overflow-x-auto rounded-xl border border-border">
        <table
          class="business-table w-full text-left text-sm"
          data-density={view.layout().density}
          data-sized={minWidth() ? '' : undefined}
          style={{ 'min-width': minWidth() }}
          aria-label={props.label}
          aria-busy={pending() ? 'true' : 'false'}
        >
          <colgroup>
            <Show when={props.selection}>
              <col class="w-12" />
            </Show>
            <For each={visible()}>
              {(col) => (
                <col
                  style={{
                    width: view.layout().widths[col.id]
                      ? view.layout().widths[col.id] + 'px'
                      : undefined,
                  }}
                />
              )}
            </For>
          </colgroup>
          <thead class="bg-muted">
            <tr>
              <Show when={props.selection}>
                <th scope="col">
                  <TableCheck
                    label="选择当前页"
                    disabled={locked() || !rows().length}
                    checked={
                      checked().size === 0
                        ? false
                        : checked().size === rows().length
                          ? true
                          : 'indeterminate'
                    }
                    change={(all) => setChecked(new Set(all ? rows().map((row) => row.id) : []))}
                  />
                </th>
              </Show>
              <For each={visible()}>
                {(column) => (
                  <th
                    scope="col"
                    aria-sort={
                      column.sort === query().sort
                        ? query().direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    <Show when={column.sort} fallback={column.label}>
                      {(key) => (
                        <PrimitiveButton
                          class="inline-flex items-center gap-1.5"
                          onClick={() => sortBy(key())}
                        >
                          {column.label}
                          <span
                            class={[
                              'size-3.5 muted',
                              key() !== query().sort
                                ? 'i-lucide-arrow-up-down'
                                : query().direction === 'asc'
                                  ? 'i-lucide-arrow-up'
                                  : 'i-lucide-arrow-down',
                            ]}
                            aria-hidden="true"
                          />
                        </PrimitiveButton>
                      )}
                    </Show>
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            <Show
              when={!failed()}
              fallback={
                <tr>
                  <td colspan={span()} class="h-32 text-center">
                    <span role="alert">加载失败，请检查网络连接。</span>
                    <Button variant="outline" size="sm" class="ml-2" onClick={retry}>
                      重试
                    </Button>
                  </td>
                </tr>
              }
            >
              <For
                each={data()?.rows ?? []}
                keyed={(row) => row.id}
                fallback={
                  <tr>
                    <td class="muted h-32 text-center" colspan={span()}>
                      <span role="status">
                        {pending() || !data() ? '正在加载…' : '没有符合条件的记录'}
                      </span>
                    </td>
                  </tr>
                }
              >
                {(row) => (
                  <tr data-selected={checked().has(row().id) ? '' : undefined}>
                    <Show when={props.selection}>
                      <td>
                        <TableCheck
                          label={'选择 ' + rowLabel(row())}
                          disabled={locked()}
                          checked={checked().has(row().id)}
                          change={(selected) => {
                            const next = new Set(checked())
                            if (selected) next.add(row().id)
                            else next.delete(row().id)
                            setChecked(next)
                          }}
                        />
                      </td>
                    </Show>
                    <For each={visible()}>{(column) => <td>{column.cell(row())}</td>}</For>
                  </tr>
                )}
              </For>
            </Show>
          </tbody>
        </table>
      </div>
      <div class="flex items-center justify-between gap-2 text-sm">
        <span class="muted" role="status">
          {pending() ? '加载中…' : failed() ? '' : `共 ${data()?.total ?? 0} 条`}
        </span>
        <div class="flex items-center gap-3">
          <span class="tabular-nums">
            {current()} / {pages()} 页
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={pending() || failed() || current() <= 1}
            aria-label="上一页"
            onClick={() => change({ page: current() - 1 })}
          >
            <span aria-hidden="true" class="i-lucide-chevron-left size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={pending() || failed() || current() >= pages()}
            aria-label="下一页"
            onClick={() => change({ page: current() + 1 })}
          >
            <span aria-hidden="true" class="i-lucide-chevron-right size-4" />
          </Button>
        </div>
      </div>
    </section>
  )
}
