import type { RouteMatch } from '@solidjs/router'
import { lazy } from 'solid-js'
import type { WorkspaceTab } from '../components/workspace/WorkspaceTabs'
import UsersLayout from './UsersLayout'

const Overview = lazy(() => import('./Overview'))
const Roles = lazy(() => import('./Roles'))
const Members = lazy(() => import('./Members'))
const MemberDetail = lazy(() => import('./MemberDetail'))

export const homeTab: WorkspaceTab = {
  path: '/',
  label: '概览',
  icon: 'i-lucide-layout-dashboard',
  render: () => <Overview />,
}

export function matchWorkspaceTab(
  match: RouteMatch | undefined,
  memberName: (id: string) => string | undefined,
): WorkspaceTab | undefined {
  if (!match) return
  const path = match.path.replace(/\/+$/, '')
  switch (match.route.info?.page) {
    case 'overview':
      return homeTab
    case 'roles':
      return { path, label: '角色管理', icon: 'i-lucide-shield-check', render: () => <Roles /> }
    case 'members':
      return {
        path,
        label: '成员',
        icon: 'i-lucide-users-round',
        render: () => (
          <UsersLayout>
            <Members />
          </UsersLayout>
        ),
      }
    case 'member': {
      // Keep the id local to this page even after the router selects a different member.
      const id = match.params.id
      if (!id) return
      return {
        path,
        get label() {
          return memberName(id) ?? `成员 ${id}`
        },
        icon: 'i-lucide-user-round',
        render: () => (
          <UsersLayout>
            <MemberDetail id={id} />
          </UsersLayout>
        ),
      }
    }
  }
}
