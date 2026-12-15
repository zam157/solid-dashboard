import { buttonVariants } from '../components/button/Button'
import { Select, SelectOptions } from '../components/select/Select'
import { FormChanged } from '../lib/drafts'
import { createMemo, createSignal, For, Show, useContext } from 'solid-js'
import { Field, FieldLabel, FieldError } from '@ui-sdk/solid/field'
import { Textarea } from '@ui-sdk/solid/textarea'
import {
  CheckField,
  ManageDialog,
  ManageForm,
  TextField,
} from '../components/account-form/AccountForm'
import { FieldFeedback } from '../components/account-form/useForm'
import { Can } from '../components/permission/Can'
import SystemPage, { displayTime } from '../components/system/SystemPage'
import { useRead } from '../lib/workspace'
import type { Bulletin } from '../lib/system'

function CategoryField(props: { categories: Bulletin['categories'] }) {
  const changed = useContext(FormChanged)
  const items = createMemo(() => [{ value: '', label: '未分类' }, ...props.categories])
  return (
    <Field class="grid gap-2">
      <FieldLabel class="field-label">公告分类</FieldLabel>
      <Select name="category" items={items()} defaultValue="" onValueChange={changed}>
        <SelectOptions items={items()} />
      </Select>
    </Field>
  )
}

function BodyField() {
  const feedback = useContext(FieldFeedback)
  return (
    <Field name="body" class="grid gap-2" invalid={feedback('body') ? true : undefined}>
      <FieldLabel class="field-label">公告正文</FieldLabel>
      <Textarea class="field-control" rows={5} maxlength={4000} required />
      <Show when={feedback('body')}>
        <FieldError match class="field-error" role="alert">
          {feedback('body')}
        </FieldError>
      </Show>
    </Field>
  )
}

export default function Notices() {
  const resource = useRead<Bulletin>(
    () => '/api/notices',
    (snapshot) => snapshot.initial?.notices,
  )
  const [unreadOnly, setUnreadOnly] = createSignal(false)
  const notices = () => resource.data()?.notices ?? []
  const unread = () => notices().filter((n) => n.recipient && !n.readAt)
  return (
    <SystemPage
      title="通知公告"
      resource={resource}
      actions={
        <Can permission="notices.publish">
          <Show when={resource.data()}>
            <ManageDialog
              action="publish"
              title="发布公告"
              trigger="发布公告"
              label="确认发布"
              description="按当前角色展示，成员变更角色后可见范围随之更新。"
            >
              <TextField name="title" label="公告标题" />
              <BodyField />
              <Show when={resource.data()?.categories.length}>
                <CategoryField categories={resource.data()?.categories ?? []} />
              </Show>
              <fieldset class="grid grid-cols-2 gap-2">
                <legend class="field-label mb-2">接收范围（全部成员或指定角色）</legend>
                <CheckField name="audience" value="*" label="全部成员" />
                <For each={resource.data()?.roles ?? []} keyed={(r) => r.id}>
                  {(role) => <CheckField name="audience" value={role().id} label={role().name} />}
                </For>
              </fieldset>
            </ManageDialog>
          </Show>
        </Can>
      }
    >
      <div class="flex items-center gap-2">
        <button
          class={buttonVariants({
            variant: 'outline',
            size: 'sm',
            class: 'aria-pressed:bg-accent',
          })}
          aria-pressed={!unreadOnly() ? 'true' : 'false'}
          onClick={() => setUnreadOnly(false)}
        >
          全部 {notices().length}
        </button>
        <button
          class={buttonVariants({
            variant: 'outline',
            size: 'sm',
            class: 'aria-pressed:bg-accent',
          })}
          aria-pressed={unreadOnly() ? 'true' : 'false'}
          onClick={() => setUnreadOnly(true)}
        >
          未读 {unread().length}
        </button>
      </div>
      <For
        each={unreadOnly() ? unread() : notices()}
        keyed={(n) => n.id}
        fallback={
          <p class="panel muted p-8 text-center">{unreadOnly() ? '暂无未读公告' : '暂无公告'}</p>
        }
      >
        {(notice) => (
          <article class="panel grid min-w-0 gap-3 p-5">
            <header class="flex flex-wrap items-center gap-2">
              <Show when={notice().category}>
                <span class="rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">
                  {notice().category}
                </span>
              </Show>
              <h2 class="min-w-0 break-all text-base font-semibold">{notice().title}</h2>
              <span class="muted ml-auto text-xs">
                {notice().withdrawn
                  ? '已撤回'
                  : !notice().recipient
                    ? '已发送'
                    : notice().readAt
                      ? '已读'
                      : '未读'}
              </span>
            </header>
            <p class="whitespace-pre-wrap break-words leading-relaxed">{notice().body}</p>
            <footer class="flex flex-wrap items-center gap-3 border-t border-border pt-3">
              <span class="muted mr-auto text-xs">
                {notice().author} · {displayTime(notice().time)} ·{' '}
                {notice().audienceNames.join('、') || '全部成员'}
              </span>
              <Show when={notice().own && !notice().withdrawn}>
                <Can permission="notices.publish">
                  <ManageDialog
                    action="withdraw"
                    id={notice().id}
                    trigger="撤回"
                    title="撤回公告"
                    label="确认撤回"
                    secondary
                    description="撤回后接收人将无法再查看这条公告。"
                  />
                </Can>
              </Show>
              <Show when={notice().recipient && !notice().readAt}>
                <ManageForm action="readNotice" id={notice().id} label="标为已读" secondary />
              </Show>
            </footer>
          </article>
        )}
      </For>
    </SystemPage>
  )
}
