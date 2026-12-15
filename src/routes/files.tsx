import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'

export const route = {
  info: { page: 'files' },
} satisfies RouteDefinition

export default function PageTitle() {
  return <Title>文件管理</Title>
}
