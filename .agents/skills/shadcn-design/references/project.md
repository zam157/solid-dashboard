# 本项目的设计对照表

这里记录 Solid Dashboard 当前的设计选择。数值用于对齐相邻视图，随项目主题和组件演进更新。通用原则见 [SKILL.md](../SKILL.md)。

## 先查已有实现

| 设计用途             | 现有入口                                                                                                                                                                                                | 使用方法                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 主题和深浅色         | [theme.css](../../../../src/theme.css)                                                                                                                                                                  | 沿用 Neutral。检查浅色和深色定义，优先使用配对的表面和文字角色。                                                  |
| 颜色、圆角和快捷样式 | [主题预设](../../../../uno-preset-shadcn.ts)、[样式配置](../../../../uno.config.ts)                                                                                                                     | 确认角色有对应工具类。面板外观已有 `panel`，主操作已有 `button-primary`。                                         |
| 页面和表单的共享样式 | [App.css](../../../../src/App.css)                                                                                                                                                                      | 查找页头、按钮、输入、焦点、状态及容器断点。                                                                      |
| 页头、内容区和指标   | [Dashboard.tsx](../../../../src/components/dashboard/Dashboard.tsx)                                                                                                                                     | `PageHeader` 放标题与页面级操作，`DashboardPanel` 放区块标题与局部操作，`StatCard` 放标签、数值、图标和补充信息。 |
| 时间范围和趋势       | [PeriodPicker](../../../../src/components/dashboard/PeriodPicker.tsx)、[TrafficChart](../../../../src/components/dashboard/TrafficChart.tsx)                                                            | 当前选择器支持 7、14、30 天。趋势图展示访问量和独立访客。其他业务先核对数据含义。                                 |
| 成员和账号           | [MemberList](../../../../src/components/member/MemberList.tsx)、[MemberAvatar](../../../../src/components/member/MemberAvatar.tsx)、[RolePicker](../../../../src/components/role-picker/RolePicker.tsx) | 概览使用紧凑的成员列表。头像有文字回退。角色选择器保留表单标签。                                                  |
| 业务表格与表单       | [DataTable](../../../../src/components/data-table/DataTable.tsx)、[AccountForm](../../../../src/components/account-form/AccountForm.tsx)                                                                | 成员、角色和审计页共用服务端分页表格。新增和编辑操作可使用 ManageDialog。                                         |
| 应用外壳与侧栏       | [侧栏指南](../../dashboard-sidebar/SKILL.md)                                                                                                                                                            | 侧栏的页面列表、折叠、移动端导航和焦点行为以专门指南为准。                                                        |

## 保持一致

- 颜色以 Neutral 为底。使用 `--chart-1` 和 `--chart-2` 区分现有两条数据系列。正向变化已有 `--positive`，焦点边界已有 `--control-outline`。这两个角色直接通过样式变量使用。
- 当前基础圆角为 `0.625rem`，小、中、大、加大四档依次为基础值的 0.6、0.8、1、1.4 倍。优先沿用预设。内容面板通常用 `xl`，常规按钮和输入用 `lg`，菜单项用 `md`。
- 当前概览的页标题为 20–22px、面板标题 16px、常规控件文字 14px、辅助信息 12px、指标值 22–28px，按默认根字号换算。沿用已有响应式样式。数据用等宽数字，保持多位数值易读。
- 内容区默认内边距为 16px，大屏为 24px。常规按钮、输入框和下拉选择器高 36px，页头紧凑操作高 32px，桌面标签高 28px。
- 仅页面导航链接使用浏览器原生的手型光标。普通按钮、标签页、下拉选项和下载操作使用默认箭头。
- 优先使用简明的 UnoCSS 工具类。常用组合可参考 `flex items-center gap-2`、`grid gap-4` 和 `size-4`。允许省略的单行文本可用 `truncate`。复杂状态、容器响应和动画写在相应样式文件里。
- 图标使用项目已配置的 Lucide 集合和可静态识别的 `i-lucide-*` 类，由组件统一尺寸。交互实现另见 [ui-sdk 指南](../../ui-sdk/SKILL.md) 和 [项目说明](../../../../AGENTS.md)。

## 工作区标签页

[WorkspaceTabs](../../../../src/components/workspace/WorkspaceTabs.tsx) 按路径保留页面，视图与标签信息在[页面注册表](../../../../src/pages/workspace.tsx)中定义。标签栏单行横向滚动，选中项用圆角底色突出，相邻未选项之间用短竖线分隔。桌面端在选中、悬停或键盘聚焦时显示关闭按钮，触屏上始终显示。验证页面切换后原有筛选、草稿与滚动位置仍在。

## 实例检查

以[首页](../../../../src/pages/Overview.tsx)为例，导出属于页头，查看全部属于成员区块。切换时间范围应联动访问量、日均访客、趋势和导出，成员数与简介完成率保持当前值。区分演示统计与实际成员资料。

以[成员页](../../../../src/pages/Members.tsx)为例，复用同一列表，保留姓名、简介、头像回退和详情入口。检查长姓名、无简介、空列表和窄屏布局。
