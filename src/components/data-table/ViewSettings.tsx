import { Button, buttonVariants } from '../button/Button'
import { Button as PrimitiveButton } from '@ui-sdk/solid/button'
import {
  Dialog,
  DialogTrigger,
  DialogTitle,
  DialogContent,
  DialogClose,
} from '@ui-sdk/solid/dialog'
import { Input } from '../input/Input'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/solid/segmented-control'
import { createSignal, For, Show } from 'solid-js'
import { densities, type Views } from './views'
import TableCheck from '../Checkbox'

export default function ViewSettings(props: {
  view: Views
  columns: { id: string; label: string }[]
}) {
  const [name, setName] = createSignal('')
  const [removing, setRemoving] = createSignal('')
  const label = () => name().trim()
  const layout = () => props.view.layout()
  const exists = () => props.view.views().some((view) => view.name === label())
  return (
    <Dialog
      onOpenChange={() => {
        setName('')
        setRemoving('')
      }}
    >
      <DialogTrigger
        class={buttonVariants({ variant: 'outline', size: 'sm', class: 'gap-2' })}
        aria-label="表格视图"
      >
        <span class="i-lucide-settings-2 size-4" aria-hidden="true" />
        视图
      </DialogTrigger>
      <DialogContent class="form-dialog panel p-5 shadow-xl">
        <div class="flex items-center justify-between">
          <DialogTitle class="font-semibold">表格视图</DialogTitle>
          <DialogClose
            class="grid size-7 place-items-center rounded-md hover:bg-accent"
            aria-label="关闭视图设置"
          >
            <span class="i-lucide-x size-4" aria-hidden="true" />
          </DialogClose>
        </div>
        <div class="mt-4 grid gap-4 text-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-medium">行密度</span>
            <SegmentedControl
              aria-label="行密度"
              class="period-picker inline-flex rounded-md border border-input"
              value={layout().density}
              onValueChange={(value) => {
                if (value) props.view.apply({ ...layout(), density: value })
              }}
            >
              <For each={Object.keys(densities) as (keyof typeof densities)[]}>
                {(key) => <SegmentedControlItem value={key}>{densities[key]}</SegmentedControlItem>}
              </For>
            </SegmentedControl>
          </div>
          <div class="grid gap-2 border-y border-border py-3">
            <div class="muted flex justify-between text-xs">
              <span>显示列</span>
              <span>列宽（像素）</span>
            </div>
            <For each={props.columns} keyed={(column) => column.id}>
              {(column) => {
                const shown = () => !layout().hidden.includes(column().id)
                return (
                  <div class="flex items-center justify-between gap-2">
                    <label class="flex min-w-0 items-center gap-2">
                      <TableCheck
                        label={column().label}
                        checked={shown()}
                        disabled={shown() && layout().hidden.length === props.columns.length - 1}
                        change={(value) => props.view.toggle(column().id, value)}
                      />
                      {column().label}
                    </label>
                    <input
                      class="field-control view-width"
                      type="number"
                      aria-label={column().label + '列宽'}
                      placeholder="自动"
                      min={96}
                      max={640}
                      disabled={!shown()}
                      value={String(layout().widths[column().id] ?? '')}
                      onChange={(event) => {
                        props.view.resize(column().id, Number(event.currentTarget.value))
                        event.currentTarget.value = String(
                          props.view.layout().widths[column().id] ?? '',
                        )
                      }}
                    />
                  </div>
                )
              }}
            </For>
          </div>
          <div class="grid gap-2">
            <span class="font-medium">我的视图</span>
            <For each={props.view.views()}>
              {(view) => (
                <div class="flex items-center gap-1">
                  <PrimitiveButton
                    class="min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left hover:bg-accent"
                    onClick={() => {
                      props.view.apply(view.layout)
                      setName(view.name)
                      setRemoving('')
                    }}
                  >
                    {view.name}
                  </PrimitiveButton>
                  <Show
                    when={removing() === view.name}
                    fallback={
                      <PrimitiveButton
                        class="muted grid size-7 place-items-center rounded-md hover:bg-accent"
                        aria-label={'删除 ' + view.name}
                        onClick={() => setRemoving(view.name)}
                      >
                        <span class="i-lucide-trash-2 size-4" aria-hidden="true" />
                      </PrimitiveButton>
                    }
                  >
                    <PrimitiveButton
                      class="text-xs text-destructive"
                      onClick={() => {
                        props.view.remove(view.name)
                        setRemoving('')
                        setName('')
                      }}
                    >
                      确认删除
                    </PrimitiveButton>
                    <PrimitiveButton class="muted ml-2 text-xs" onClick={() => setRemoving('')}>
                      取消
                    </PrimitiveButton>
                  </Show>
                </div>
              )}
            </For>
            <form
              class="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (label()) {
                  props.view.save(label())
                  setName('')
                  setRemoving('')
                }
              }}
            >
              <Input
                class="min-w-0 flex-1"
                aria-label="视图名称"
                placeholder="输入视图名称"
                maxlength={32}
                value={name()}
                onValueChange={setName}
              />
              <Button type="submit" disabled={!label()}>
                {exists() ? '更新视图' : '保存视图'}
              </Button>
            </form>
            <p class="muted text-xs" role="status">
              {props.view.local()
                ? '布局自动保存在此浏览器，点击视图名称即可应用。'
                : '浏览器存储不可用，布局仅在当前页面生效。'}
            </p>
          </div>
          <div class="flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                props.view.reset()
                setName('')
              }}
            >
              恢复默认
            </Button>
            <DialogClose class={buttonVariants({ size: 'sm' })}>完成</DialogClose>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
