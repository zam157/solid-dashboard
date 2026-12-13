import { Title } from '@solidjs/meta'
import type { RouteDefinition, RouteProps } from '@solidjs/router'
import { createMemo } from 'solid-js'
import { getCurrentUser, getUser, getUsers } from '../../lib/users'

export const route = {
  info: { page: 'member' },
  preload: ({ params }) => {
    if (params.id) void getUser(params.id)
    void getCurrentUser()
    void getUsers()
  },
} satisfies RouteDefinition

export default function MemberRoute(props: RouteProps<'/users/:id'>) {
  const member = createMemo(() => getUser(props.params.id))
  return <Title>{member()?.name ?? '成员详情'}</Title>
}
