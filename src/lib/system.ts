export const switches = {
  'users.create': '新增成员',
  'users.export': '导出成员',
}
export type Switch = keyof typeof switches
export type Flags = Record<Switch, boolean>
export interface Dictionary {
  code: string
  name: string
  enabled: boolean
}
export interface Option {
  id: string
  dictionary: string
  value: string
  label: string
  position: number
  enabled: boolean
}
export interface Catalog {
  types: Dictionary[]
  items: Option[]
}
export interface Settings {
  flags: Flags
  history: { id: number; key: Switch; enabled: boolean; actor: string; time: number }[]
}
export interface Notice {
  id: string
  title: string
  body: string
  category: string | null
  author: string
  time: number
  readAt: number | null
  audienceNames: string[]
  withdrawn: boolean
  recipient: boolean
  own: boolean
}
export interface Bulletin {
  notices: Notice[]
  roles: { id: string; name: string }[]
  categories: { value: string; label: string }[]
}
export const systemActions = {
  menu: '保存菜单配置',
  uploadFile: '上传文件',
  deleteFile: '删除文件',
  dictionary: '保存字典',
  option: '保存选项',
  deleteOption: '删除选项',
  deleteDictionary: '删除字典',
  setting: '修改系统参数',
  publish: '发布公告',
  withdraw: '撤回公告',
  readNotice: '标为已读',
}
export type SystemAction = keyof typeof systemActions
