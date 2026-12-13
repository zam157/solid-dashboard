import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'roles' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>角色管理</Title>
}
