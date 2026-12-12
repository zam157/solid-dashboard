import { Title } from '@solidjs/meta'
import type { RouteDefinition, RouteProps } from '@solidjs/router'
import { Button } from '@ui-sdk/solid/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field'
import { Input } from '@ui-sdk/solid/input'
import { Show, createMemo, isPending } from 'solid-js'

import MemberAvatar from '../../components/MemberAvatar'
import { getCurrentUser, getUser, getUsers, renameUser } from '../../lib/users'
import { paths } from '../../router'

export const route = {
  preload: ({ params }) => {
    if (params.id) void getUser(params.id)
    void getCurrentUser()
    void getUsers()
  },
} satisfies RouteDefinition

export default function User(props: RouteProps<'/users/:id'>) {
  const user = createMemo(() => getUser(props.params.id))
  const currentUser = createMemo(() => getCurrentUser())

  return (
    <div class="grid gap-4">
      <a class="action-link inline-flex w-fit items-center gap-1 text-sm" href={paths.users()}>
        <span class="i-lucide-arrow-left size-3.5" aria-hidden="true" />
        返回成员列表
      </a>
      <section class="panel p-5 sm:p-6" aria-busy={isPending(user) ? 'true' : 'false'}>
        <Show when={user()} keyed fallback={<p class="muted">找不到该成员。</p>}>
          {(member) => (
            <>
              <Title>{member.name}</Title>
              <div class="flex items-center gap-4">
                <MemberAvatar name={member.name} large />
                <div class="min-w-0">
                  <h2 class="break-words text-xl font-semibold">{member.name}</h2>
                  <p class="muted mt-1 text-sm">{member.title}</p>
                </div>
              </div>
              <Show
                when={currentUser()}
                fallback={
                  <p class="muted mt-6 text-sm">
                    <a class="action-link" href={paths()}>
                      登录演示
                    </a>
                    后可修改姓名。
                  </p>
                }
              >
                <form
                  class="mt-6 grid max-w-sm gap-4"
                  action={renameUser.with(props.params.id)}
                  method="post"
                >
                  <Field class="grid gap-2" name="name">
                    <FieldLabel class="field-label">姓名</FieldLabel>
                    <Input
                      class="field-control"
                      defaultValue={member.name}
                      maxlength={80}
                      pattern=".*\S.*"
                      required
                    />
                    <FieldError class="field-error" match="valueMissing">
                      请输入姓名。
                    </FieldError>
                    <FieldError class="field-error" match="patternMismatch">
                      请输入至少一个非空白字符。
                    </FieldError>
                  </Field>
                  <Button class="button button-primary w-fit" type="submit">
                    保存姓名
                  </Button>
                </form>
              </Show>
            </>
          )}
        </Show>
      </section>
    </div>
  )
}
