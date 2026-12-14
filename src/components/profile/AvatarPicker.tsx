import { Radio, RadioGroup } from '@ui-sdk/solid/radio'
import { For, Show, useContext } from 'solid-js'
import { avatars, isAvatar, type AvatarKey } from '../../lib/profile'
import { FormChanged } from '../../lib/drafts'
import { FieldFeedback } from '../account-form/useForm'
import MemberAvatar from '../member/MemberAvatar'
import './profile.css'

export default function AvatarPicker(props: { name: string; image?: string | null }) {
  const feedback = useContext(FieldFeedback)
  const changed = useContext(FormChanged)
  return (
    <fieldset class="grid min-w-0 gap-2">
      <legend class="field-label mb-2" data-invalid={feedback('avatar') ? '' : undefined}>
        头像
      </legend>
      <RadioGroup
        name="avatar"
        aria-label="预设头像"
        class="flex flex-wrap gap-2"
        defaultValue={isAvatar(props.image) ? props.image : 'initials'}
        onValueChange={changed}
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
      </RadioGroup>
      <Show when={feedback('avatar')}>
        <p class="field-error" role="alert">
          {feedback('avatar')}
        </p>
      </Show>
    </fieldset>
  )
}
