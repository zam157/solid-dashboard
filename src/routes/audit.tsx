import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'audit' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>审计日志</Title>
}
