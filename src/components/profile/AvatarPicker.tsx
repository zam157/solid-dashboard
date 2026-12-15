import { buttonVariants } from '../button/Button'
import { Radio, RadioGroup } from '@ui-sdk/solid/radio'
import { avatarUrl, avatarLimit, imageTypes } from '../../lib/files'
import { For, Show, useContext, createSignal, createEffect, onSettled } from 'solid-js'
import { avatars, isAvatar, type AvatarKey } from '../../lib/profile'
import { FormChanged } from '../../lib/drafts'
import { FieldFeedback } from '../account-form/useForm'
import MemberAvatar from '../member/MemberAvatar'
import './profile.css'

export default function AvatarPicker(props: { name: string; image?: string | null }) {
  const feedback = useContext(FieldFeedback)
  const changed = useContext(FormChanged)
  const [choice, setChoice] = createSignal<string>()
  const stored = () =>
    avatarUrl(props.image) ? 'uploaded' : isAvatar(props.image) ? props.image : 'initials'
  const [preview, setPreview] = createSignal('')
  const [error, setError] = createSignal('')
  let input: HTMLInputElement
  let url = ''
  function clear() {
    if (url) URL.revokeObjectURL(url)
    url = ''
    input.value = ''
    setPreview('')
    setError('')
  }
  onSettled(() => () => {
    if (url) URL.revokeObjectURL(url)
  })
  createEffect(
    () => props.image,
    () => {
      if (input && url) clear()
    },
  )
  function selectPhoto() {
    const file = input.files?.[0]
    if (!file) return
    if (!imageTypes.includes(file.type) || file.size > avatarLimit || !file.size) {
      clear()
      setChoice(undefined)
      setError('请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片')
      return
    }
    if (url) URL.revokeObjectURL(url)
    url = URL.createObjectURL(file)
    setPreview(url)
    setChoice('uploaded')
    setError('')
    changed()
  }
  return (
    <fieldset class="grid min-w-0 gap-2">
      <legend class="field-label mb-2" data-invalid={feedback('avatar') ? '' : undefined}>
        头像
      </legend>
      <RadioGroup
        name="avatar"
        aria-label="预设头像"
        class="flex flex-wrap gap-2"
        value={choice() ?? stored()}
        onValueChange={(value) => {
          if (!value) return
          if (value !== 'uploaded') clear()
          setChoice(value)
          changed()
        }}
      >
        <For each={Object.keys(avatars) as AvatarKey[]}>
          {(key) => (
            <Radio
              class="profile-option grid size-10 place-items-center rounded-xl"
              value={key}
              aria-label={avatars[key]}
              title={avatars[key]}
            >
              <MemberAvatar image={key} name={props.name} />
            </Radio>
          )}
        </For>
        <Show when={preview() || avatarUrl(props.image)}>
          {(src) => (
            <Radio
              class="profile-option grid size-10 place-items-center rounded-xl"
              value="uploaded"
              aria-label="自定义头像"
            >
              <img src={src()} class="size-8 rounded-lg object-cover" alt="" />
            </Radio>
          )}
        </Show>
      </RadioGroup>
      <div class="flex flex-wrap items-center gap-2">
        <input
          ref={(el) => {
            input = el
          }}
          hidden
          type="file"
          name="photo"
          accept={imageTypes.join(',')}
          onChange={selectPhoto}
          aria-label="选择头像文件"
        />
        <button
          type="button"
          class={buttonVariants({ variant: 'outline', size: 'sm', class: 'gap-2' })}
          onClick={() => input.click()}
        >
          <span aria-hidden="true" class="i-lucide-upload size-4" />
          上传头像
        </button>
        <span class="muted text-xs">JPG、PNG 或 WebP，最多 5 MB</span>
      </div>
      <Show when={preview()}>
        <p class="muted text-xs">保存资料后生效，图片将居中裁剪为正方形。</p>
      </Show>
      <Show when={error()}>
        <p role="alert" class="field-error">
          {error()}
        </p>
      </Show>
      <Show when={feedback('avatar')}>
        <p class="field-error" role="alert">
          {feedback('avatar')}
        </p>
      </Show>
    </fieldset>
  )
}
