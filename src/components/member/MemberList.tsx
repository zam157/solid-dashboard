import { For } from 'solid-js'
import type { Member } from '../../lib/access'
import { paths } from '../../router'
import MemberAvatar from './MemberAvatar'

export default function MemberList(props: { members: readonly Member[] }) {
  return (
    <ul class="member-list">
      <For
        each={props.members}
        keyed={(member) => member.id}
        fallback={<li class="muted p-5 text-sm">暂无成员</li>}
      >
        {(member) => (
          <li>
            <a class="member-row" href={paths.users(member().id)} aria-label={member().name}>
              <MemberAvatar image={member().image} name={member().name} />
              <span class="min-w-0">
                <span class="block text-sm font-medium">{member().name}</span>
                <span class="muted mt-0.5 block text-xs">{member().email}</span>
              </span>
              <span class="muted ml-auto max-w-30 shrink-0 truncate text-xs">
                {member().disabled ? '已停用' : member().roleName}
              </span>
              <span class="row-chevron i-lucide-chevron-right size-4 shrink-0" aria-hidden="true" />
            </a>
          </li>
        )}
      </For>
    </ul>
  )
}
