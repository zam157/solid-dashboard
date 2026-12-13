import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'
import { httpStatus } from '@solidjs/web'

import { paths } from '../router'

export const route = {
  preload: () => httpStatus(404),
} satisfies RouteDefinition

export default function NotFound() {
  return (
    <section>
      <Title>页面不存在</Title>
      <h1 class="text-xl font-semibold">页面不存在</h1>
      <a class="action-link mt-4 inline-block text-sm" href={paths()}>
        返回概览
      </a>
    </section>
  )
}
