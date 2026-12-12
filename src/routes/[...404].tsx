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
      <h1 class="text-3xl font-bold">页面不存在</h1>
      <a class="action-link mt-5 inline-block" href={paths()}>
        返回概览
      </a>
    </section>
  )
}
