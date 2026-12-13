import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'
import { getDemoTraffic } from '../lib/traffic'
import { getCurrentUser, getUsers } from '../lib/users'

export const route = {
  info: { page: 'overview' },
  preload: () => {
    void getCurrentUser()
    void getUsers()
    void getDemoTraffic()
  },
} satisfies RouteDefinition

export default function OverviewRoute() {
  return <Title>概览</Title>
}
