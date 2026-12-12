import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'
import { createMemo } from 'solid-js'

import { DashboardPanel } from '../../components/dashboard/Dashboard'
import MemberList from '../../components/MemberList'
import { getUsers } from '../../lib/users'

export const route = {
  preload: () => void getUsers(),
} satisfies RouteDefinition

export default function UsersIndex() {
  const users = createMemo(() => getUsers())
  return (
    <>
      <Title>成员</Title>
      <DashboardPanel
        title="成员列表"
        actions={<span class="muted text-sm">共 {users().length} 人</span>}
      >
        <MemberList members={users()} />
      </DashboardPanel>
    </>
  )
}
