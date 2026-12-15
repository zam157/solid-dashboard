import * as v from 'valibot'

export const menuDefaults = {
  overview: ['概览', 'i-lucide-layout-dashboard'],
  members: ['成员', 'i-lucide-users-round'],
  roles: ['角色管理', 'i-lucide-shield-check'],
  dictionaries: ['字典管理', 'i-lucide-book-open'],
  settings: ['系统参数', 'i-lucide-settings-2'],
  files: ['文件管理', 'i-lucide-folder-open'],
  notices: ['通知公告', 'i-lucide-megaphone'],
  audit: ['审计日志', 'i-lucide-scroll-text'],
  menus: ['菜单管理', 'i-lucide-list-tree'],
} as const

export const menuIcons = {
  'i-lucide-layout-dashboard': '概览',
  'i-lucide-users-round': '成员',
  'i-lucide-shield-check': '权限',
  'i-lucide-book-open': '书本',
  'i-lucide-settings-2': '设置',
  'i-lucide-folder-open': '文件夹',
  'i-lucide-megaphone': '公告',
  'i-lucide-scroll-text': '日志',
  'i-lucide-list-tree': '菜单',
  'i-lucide-house': '首页',
  'i-lucide-chart-column': '统计',
  'i-lucide-bell': '通知',
  'i-lucide-key-round': '密钥',
  'i-lucide-database': '数据',
  'i-lucide-layers': '图层',
  'i-lucide-file-text': '文档',
  'i-lucide-contact': '通讯录',
  'i-lucide-briefcase-business': '工作',
}

export type MenuPage = keyof typeof menuDefaults
const pages = Object.keys(menuDefaults) as MenuPage[]
const label = v.pipe(
  v.string(),
  v.check((value) => value.trim() === value),
  v.nonEmpty(),
  v.maxLength(24),
  v.regex(/^[^\p{Cc}\p{Cf}]+$/u),
)
const groupId = v.pipe(v.string(), v.uuid())
const layoutSchema = v.strictObject({
  groups: v.pipe(v.array(v.strictObject({ id: groupId, name: label })), v.maxLength(20)),
  items: v.pipe(
    v.array(
      v.strictObject({
        page: v.picklist(pages),
        label,
        icon: v.picklist(Object.keys(menuIcons)),
        visible: v.boolean(),
        group: v.union([v.literal(''), groupId]),
      }),
    ),
    v.length(pages.length),
  ),
})
export type MenuLayout = v.InferOutput<typeof layoutSchema>
export type MenuItem = MenuLayout['items'][number]
export interface MenuConfig {
  revision: number
  layout: MenuLayout
}

export function defaultLayout(): MenuLayout {
  return {
    groups: [],
    items: pages.map((page) => {
      const [label, icon] = menuDefaults[page]
      return { page, label, icon, visible: true, group: '' }
    }),
  }
}

export function validateLayout(input: unknown) {
  const result = v.safeParse(layoutSchema, input)
  if (!result.success)
    return { error: '请检查菜单配置，分组和菜单名称需为 1 至 24 个字符，首尾不能有空格。' } as const
  const { groups, items } = result.output
  const ids = new Set(groups.map((g) => g.id))
  if (groups.some((g) => g.name === '未分组'))
    return { error: '请使用「未分组」以外的分组名称' } as const
  if (ids.size !== groups.length || new Set(groups.map((g) => g.name)).size !== groups.length)
    return { error: '分组不能重复' } as const
  if (
    new Set(items.map((i) => i.page)).size !== pages.length ||
    items.some((i) => i.group && !ids.has(i.group))
  )
    return { error: '菜单重复或所属分组不存在' } as const
  if (new Set(items.map((i) => i.label)).size !== items.length)
    return { error: '菜单名称不能重复' } as const
  if (items.some((i) => i.page === 'menus' && !i.visible))
    return { error: '菜单管理入口必须保留' } as const
  return { layout: result.output } as const
}

export function sections(layout: MenuLayout) {
  return [{ id: '', name: '' }, ...layout.groups].map((group) => ({
    ...group,
    items: layout.items.filter((item) => item.group === group.id),
  }))
}
