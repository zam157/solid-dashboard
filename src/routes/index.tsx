import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'overview' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>概览</Title>
}
