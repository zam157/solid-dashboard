import { avatarUrl } from '../../lib/files'
import { Avatar, AvatarFallback, AvatarImage } from '@ui-sdk/solid/avatar'
import { Show } from 'solid-js'
import { isAvatar, type AvatarKey } from '../../lib/profile'

const icons: Record<AvatarKey, string> = {
  initials: '',
  cat: 'i-lucide-cat',
  rabbit: 'i-lucide-rabbit',
  bird: 'i-lucide-bird',
  fish: 'i-lucide-fish',
  sprout: 'i-lucide-sprout',
}

export default function MemberAvatar(props: {
  name: string
  image?: string | null
  large?: boolean
}) {
  const preset = () => (isAvatar(props.image) ? props.image : 'initials')
  const initials = () =>
    props.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => Array.from(word)[0] ?? '')
      .join('')
      .toUpperCase()
  return (
    <Avatar
      class="member-avatar"
      data-avatar={preset()}
      data-large={props.large ? '' : undefined}
      aria-hidden="true"
    >
      <Show when={avatarUrl(props.image)}>
        {(src) => <AvatarImage src={src()} alt="" class="size-full object-cover" />}
      </Show>
      <AvatarFallback class="grid place-items-center">
        <Show when={icons[preset()]} fallback={initials()}>
          <span class={[icons[preset()], 'text-[1.5em]']} />
        </Show>
      </AvatarFallback>
    </Avatar>
  )
}
