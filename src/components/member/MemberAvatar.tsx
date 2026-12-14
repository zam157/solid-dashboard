import { Avatar, AvatarFallback } from '@ui-sdk/solid/avatar'

export default function MemberAvatar(props: { name: string; large?: boolean }) {
  return (
    <Avatar class="member-avatar" data-large={props.large ? '' : undefined} aria-hidden="true">
      <AvatarFallback>
        {props.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => Array.from(word)[0] ?? '')
          .join('')
          .toUpperCase()}
      </AvatarFallback>
    </Avatar>
  )
}
