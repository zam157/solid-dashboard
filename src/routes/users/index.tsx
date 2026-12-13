import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'
import { getUsers } from '../../lib/users'

export const route = {
  info: { page: 'members' },
  preload: () => void getUsers(),
} satisfies RouteDefinition

export default function MembersRoute() {
  return <Title>成员</Title>
}
