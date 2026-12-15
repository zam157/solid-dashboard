import { paths } from '../router'
import { can, pagePermission, type Principal } from '../lib/access'
import { lazy } from 'solid-js'
import type { WorkspaceTab } from '../components/workspace/WorkspaceTabs'
import UsersLayout from './UsersLayout'

const Profile = lazy(() => import('./Profile'))
const Overview = lazy(() => import('./Overview'))
const Dictionaries = lazy(() => import('./Dictionaries'))
const Settings = lazy(() => import('./Settings'))
const Notices = lazy(() => import('./Notices'))
const Files = lazy(() => import('./Files'))
const Audit = lazy(() => import('./Audit'))
const Roles = lazy(() => import('./Roles'))
const Members = lazy(() => import('./Members'))
const MemberDetail = lazy(() => import('./MemberDetail'))

export const homeTab: WorkspaceTab = {
  path: '/',
  label: '概览',
  icon: 'i-lucide-layout-dashboard',
  render: () => <Overview />,
}

const pages = [
  { ...homeTab, page: 'overview' },
  {
    page: 'members',
    path: String(paths.users()),
    label: '成员',
    icon: 'i-lucide-users-round',
    render: () => (
      <UsersLayout>
        <Members />
      </UsersLayout>
    ),
  },
  {
    page: 'roles',
    path: String(paths.roles()),
    label: '角色管理',
    icon: 'i-lucide-shield-check',
    render: () => <Roles />,
  },
  {
    page: 'profile',
    path: String(paths.profile()),
    label: '个人中心',
    icon: 'i-lucide-circle-user-round',
    render: () => <Profile />,
  },
  {
    page: 'dictionaries',
    path: String(paths.dictionaries()),
    label: '字典管理',
    icon: 'i-lucide-book-open',
    render: () => <Dictionaries />,
  },
  {
    page: 'settings',
    path: String(paths.settings()),
    label: '系统参数',
    icon: 'i-lucide-settings-2',
    render: () => <Settings />,
  },
  {
    page: 'files',
    path: String(paths.files()),
    label: '文件管理',
    icon: 'i-lucide-folder-open',
    render: () => <Files />,
  },
  {
    page: 'notices',
    path: String(paths.notices()),
    label: '通知公告',
    icon: 'i-lucide-megaphone',
    render: () => <Notices />,
  },
  {
    page: 'audit',
    path: String(paths.audit()),
    label: '审计日志',
    icon: 'i-lucide-scroll-text',
    render: () => <Audit />,
  },
]

export function availablePages(actor: Principal) {
  return pages.filter(({ page }) => {
    const permission = pagePermission(page)
    return !permission || can(actor, permission)
  })
}

export function memberTab(id: string, name: (id: string) => string | undefined): WorkspaceTab {
  return {
    path: String(paths.users(id)),
    get label() {
      return name(id) ?? '成员详情'
    },
    icon: 'i-lucide-user-round',
    render: () => (
      <UsersLayout>
        <MemberDetail id={id} />
      </UsersLayout>
    ),
  }
}
