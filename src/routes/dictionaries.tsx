import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'dictionaries' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>字典管理</Title>
}
