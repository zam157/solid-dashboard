import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'notices' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>通知公告</Title>
}
