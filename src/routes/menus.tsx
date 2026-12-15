import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'menus' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>菜单管理</Title>
}
