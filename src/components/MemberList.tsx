import { For } from 'solid-js'
import { paths } from '../router'
import MemberAvatar from './MemberAvatar'

interface Member {
  id: string
  name: string
  title: string
}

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
              <MemberAvatar name={member().name} />
              <span class="min-w-0">
                <span class="block text-sm font-medium">{member().name}</span>
                <span class="muted mt-0.5 block text-xs">{member().title || '暂无简介'}</span>
              </span>
              <span class="row-chevron i-lucide-chevron-right size-4 shrink-0" aria-hidden="true" />
            </a>
          </li>
        )}
      </For>
    </ul>
  )
}
