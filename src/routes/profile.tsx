import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'profile' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>个人中心</Title>
}
