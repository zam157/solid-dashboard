import { buttonVariants } from '../components/button/Button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/solid/dialog'
import { createSignal, For, Show } from 'solid-js'
import { ManageDialog } from '../components/account-form/AccountForm'
import { Can } from '../components/permission/Can'
import SystemPage, { displayTime } from '../components/system/SystemPage'
import { fileUrl, imageTypes, type FileEntry } from '../lib/files'
import { useRead } from '../lib/workspace'

function Preview(props: { file: FileEntry }) {
  const [open, setOpen] = createSignal(false)
  return (
    <Dialog open={open()} onOpenChange={setOpen}>
      <DialogTrigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>预览</DialogTrigger>
      <DialogContent class="form-dialog panel grid min-w-0 gap-4 p-4 shadow-xl">
        <header class="flex min-w-0 items-center gap-3">
          <DialogTitle class="min-w-0 flex-1 truncate font-medium">{props.file.name}</DialogTitle>
          <DialogClose class={buttonVariants({ variant: 'outline', size: 'sm' })}>关闭</DialogClose>
        </header>
        <Show when={open()}>
          <Show
            when={props.file.mime === 'text/plain'}
            fallback={
              <img
                alt={props.file.name}
                src={fileUrl(props.file.id)}
                class="max-h-[60vh] w-full object-contain"
              />
            }
          >
            <iframe
              title="文本预览"
              sandbox=""
              class="h-80 w-full rounded-md bg-white"
              src={fileUrl(props.file.id)}
            />
            <Show when={props.file.size > 65536}>
              <p class="muted text-xs">仅预览前 64 KB，下载后可查看全文。</p>
            </Show>
          </Show>
        </Show>
      </DialogContent>
    </Dialog>
  )
}

export default function Files() {
  const resource = useRead<FileEntry[]>(
    () => '/api/files',
    (s) => s.initial?.files,
  )
  const [query, setQuery] = createSignal('')
  const rows = () =>
    resource
      .data()
      ?.filter((file) => file.name.toLowerCase().includes(query().trim().toLowerCase())) ?? []
  return (
    <SystemPage
      title="文件管理"
      resource={resource}
      actions={
        <Can permission="files.upload">
          <ManageDialog
            action="uploadFile"
            title="上传文件"
            trigger="上传文件"
            label="上传"
            description="支持 JPG、PNG、WebP、TXT 和 PDF，单个文件最多 10 MB。PDF 仅供下载。"
          >
            <label class="grid min-w-0 gap-2">
              <span class="field-label">选择文件</span>
              <input
                class="field-control min-w-0"
                type="file"
                name="file"
                accept={[...imageTypes, 'text/plain', 'application/pdf'].join(',')}
                required
              />
            </label>
          </ManageDialog>
        </Can>
      }
    >
      <div class="flex items-center gap-3">
        <input
          type="search"
          aria-label="搜索文件"
          placeholder="搜索文件名"
          class="field-control max-w-xs"
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
        <span class="muted shrink-0 text-xs">{rows().length} 个文件</span>
      </div>
      <div class="grid min-w-0 divide-y divide-border rounded-xl border border-border">
        <For
          each={rows()}
          keyed={(file) => file.id}
          fallback={
            <p class="muted py-12 text-center">{query() ? '没有匹配的文件' : '暂无文件'}</p>
          }
        >
          {(file) => (
            <article class="flex min-w-0 flex-wrap items-center gap-3 p-4">
              <div class="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary">
                <Show
                  when={imageTypes.includes(file().mime)}
                  fallback={<span aria-hidden="true" class="i-lucide-file-text size-5" />}
                >
                  <img
                    loading="lazy"
                    alt=""
                    class="size-full object-cover"
                    src={fileUrl(file().id)}
                  />
                </Show>
              </div>
              <div class="min-w-0 flex-1 basis-44">
                <h2 class="truncate font-medium" title={file().name}>
                  {file().name}
                </h2>
                <p class="muted mt-1 break-words text-xs">
                  {file().owner} · {Math.ceil(file().size / 1024)} KB · {displayTime(file().time)}
                </p>
              </div>
              <div class="ml-auto flex gap-2">
                <Show when={file().mime !== 'application/pdf'}>
                  <Preview file={file()} />
                </Show>
                <a
                  class={buttonVariants({ variant: 'outline', size: 'sm' })}
                  href={fileUrl(file().id, true)}
                  download={file().name}
                >
                  下载
                </a>
                <Can permission="files.delete">
                  <ManageDialog
                    action="deleteFile"
                    id={file().id}
                    title="删除文件"
                    description={'确认删除「' + file().name + '」？删除后无法恢复。'}
                    trigger="删除"
                    label="确认删除"
                    secondary
                  />
                </Can>
              </div>
            </article>
          )}
        </For>
      </div>
    </SystemPage>
  )
}
