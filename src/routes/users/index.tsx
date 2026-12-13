import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'members' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>成员</Title>
}
