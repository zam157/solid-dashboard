import { schemas } from '../lib/forms'
import { Title } from '@solidjs/meta'
import { env } from 'virtual:solid-env/client'
import { SubmitForm, TextField } from '../components/account-form/AccountForm'

export default function Login() {
  return (
    <main class="grid min-h-dvh place-items-center p-4">
      <Title>登录 · {env.VITE_APP_NAME}</Title>
      <div class="w-full max-w-sm">
        <div class="mb-6 flex items-center justify-center gap-2.5 font-semibold">
          <span class="brand-mark">
            <span class="i-lucide-gallery-vertical-end size-4" aria-hidden="true" />
          </span>
          {env.VITE_APP_NAME}
        </div>
        <section class="panel grid gap-5 p-6">
          <div>
            <h1 class="text-xl font-semibold">登录工作区</h1>
            <p class="muted mt-1 text-sm">使用管理员分配的邮箱和密码登录。</p>
          </div>
          <SubmitForm schema={schemas.login} path="/api/login" label="登录" wide>
            <TextField name="email" type="email" autocomplete="username" label="邮箱" max={254} />
            <TextField
              name="password"
              type="password"
              autocomplete="current-password"
              label="密码"
              max={128}
            />
          </SubmitForm>
        </section>
      </div>
    </main>
  )
}
