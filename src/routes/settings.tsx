import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'settings' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>系统参数</Title>
}
