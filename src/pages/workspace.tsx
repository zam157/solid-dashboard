import { paths } from '../router'
import { menuDefaults, type MenuLayout, type MenuPage } from '../lib/menu'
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

const Menus = lazy(() => import('./Menus'))

const routes = {
  overview: { path: '/', render: () => <Overview /> },
  members: {
    path: String(paths.users()),
    render: () => (
      <UsersLayout>
        <Members />
      </UsersLayout>
    ),
  },
  roles: { path: String(paths.roles()), render: () => <Roles /> },
  dictionaries: { path: String(paths.dictionaries()), render: () => <Dictionaries /> },
  settings: { path: String(paths.settings()), render: () => <Settings /> },
  files: { path: String(paths.files()), render: () => <Files /> },
  notices: { path: String(paths.notices()), render: () => <Notices /> },
  audit: { path: String(paths.audit()), render: () => <Audit /> },
  menus: { path: String(paths.menus()), render: () => <Menus /> },
} satisfies Record<MenuPage, Pick<WorkspaceTab, 'path' | 'render'>>

// Keep cached tab identities stable across menu edits.
export function createPages(layout: () => MenuLayout) {
  const pages = (Object.keys(routes) as MenuPage[]).map((page) => {
    const item = () => layout().items.find((entry) => entry.page === page)
    return {
      ...routes[page],
      page,
      get label() {
        return item()?.label ?? menuDefaults[page][0]
      },
      get icon() {
        return item()?.icon ?? menuDefaults[page][1]
      },
    }
  })
  const profile = {
    page: 'profile',
    path: String(paths.profile()),
    label: '个人中心',
    icon: 'i-lucide-circle-user-round',
    render: () => <Profile />,
  } as const
  return [...pages, profile]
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
