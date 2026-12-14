import { Button } from '@ui-sdk/solid/button'
import { Input } from '@ui-sdk/solid/input'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/solid/segmented-control'
import { For, Show, createEffect, createSignal } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { defaults, type Page, type Tables, type TableName } from '../../lib/tables'
import { useRead } from '../../lib/workspace'

interface TableQuery {
  sort: string
  direction: string
  page: number
  filter: string
  q: string
}

interface Column<T> {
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
  children?: JSX.Element
}) {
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
  const pages = () => Math.max(1, Math.ceil((data()?.total ?? 0) / (data()?.size ?? 10)))
  const current = () => data()?.page ?? 1
  function change(fields: Partial<TableQuery>) {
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
        <div class="relative w-full max-w-xs">
          <span aria-hidden="true" class="muted i-lucide-search absolute left-3 top-2.5 size-4" />
          <Input
            class="field-control"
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
        <div class="ml-auto flex items-center gap-2">
          <Button
            class="button button-secondary button-sm"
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
          aria-label={props.label}
          aria-busy={pending() ? 'true' : 'false'}
        >
          <thead class="bg-muted">
            <tr>
              <For each={props.columns}>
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
                        <Button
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
                        </Button>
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
                  <td colspan={props.columns.length} class="h-32 text-center">
                    <span role="alert">加载失败，请检查网络连接。</span>
                    <Button class="button button-secondary button-sm ml-2" onClick={retry}>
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
                    <td class="muted h-32 text-center" colspan={props.columns.length}>
                      <span role="status">
                        {pending() || !data() ? '正在加载…' : '没有符合条件的记录'}
                      </span>
                    </td>
                  </tr>
                }
              >
                {(row) => (
                  <tr>
                    <For each={props.columns}>{(column) => <td>{column.cell(row())}</td>}</For>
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
            class="button button-secondary button-sm"
            disabled={pending() || failed() || current() <= 1}
            aria-label="上一页"
            onClick={() => change({ page: current() - 1 })}
          >
            <span aria-hidden="true" class="i-lucide-chevron-left size-4" />
          </Button>
          <Button
            class="button button-secondary button-sm"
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
