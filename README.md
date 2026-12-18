# Solid Dashboard

基于 [Solid 2 全栈模板](https://github.com/solidjs/templates/tree/331a9bd96a7b1103e3fe1e037c41551445793844/solid-v2/fullstack) 搭建，UnoCSS 接入参考 [with-unocss 模板](https://github.com/solidjs/templates/tree/331a9bd96a7b1103e3fe1e037c41551445793844/solid-v2/with-unocss)。

## 本地开发

使用 Node.js 24+ 和 pnpm 12。首次运行时安装依赖，复制环境配置并生成会话密钥。

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

将随机值写入本地 `.env` 的 `SESSION_SECRET`，创建独立的 PostgreSQL 数据库并配置 `DATABASE_URL`。用自己的邮箱替换示例邮箱，在项目根目录执行下列命令。

```sh
pnpm db:migrate
pnpm admin:init admin@example.com
pnpm dev
```

初始化命令仅供空库使用，在终端显示一次随机密码。也可在运行该命令时通过进程环境传入 `ADMIN_PASSWORD`（12 至 128 个字符），不要把密码写进仓库或共享日志。默认打开 <http://localhost:3000>，登录后在「侧栏账号菜单 → 个人中心 → 修改密码」更换密码。

| 配置项            | 用途                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`  | 至少 32 字符的随机密钥，传给 Better Auth。替换后原登录会话失效                                              |
| `BETTER_AUTH_URL` | 浏览器实际访问的来源，默认 `http://localhost:3000`。协议、域名、端口须匹配。反向代理部署使用外部 HTTPS 地址 |
| `DATABASE_URL`    | PostgreSQL 连接串，仅服务端读取。远程连接按服务商要求配置 TLS 和证书                                        |
| `VITE_APP_NAME`   | 可选，构建时确定应用名称                                                                                    |

## 账号与权限

使用 Better Auth 服务端 API 和 Admin 插件，登录方式为邮箱和密码。前端使用 Solid 2 与 ui-sdk，未引入面向 Solid 1 的可选客户端适配器。没有公开注册或演示登录入口。登录会话有效期固定为 7 天，登录限流记录存入 PostgreSQL。已登录页面和接口响应使用 `private, no-store`。

| 路径                                             | 访问范围                                                                         |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| `/`                                              | 工作区概览，成员和活动统计按各自权限显示                                         |
| `/users`、`/users/:id`                           | 具有查看成员权限的角色可搜索成员和查看详情。编辑权限允许修改非管理员的姓名、简介 |
| `/profile`                                       | 个人中心，编辑本人姓名、简介及头像，修改密码，查看和撤销本人的其他登录会话       |
| `/roles`                                         | 具有查看角色权限的账号可查看角色列表。新增角色、修改名称和分配权限独立授权       |
| `/api/login`、`/api/logout`、`/api/password`     | 同源 POST，改密需要当前密码。改密会撤销其他会话                                  |
| `/api/devices`                                   | 仅返回本人有效会话的 ID、设备类型、登录和到期时间及当前会话标记                  |
| `/api/session`                                   | 返回当前会话与权限的指纹，未登录返回 null                                        |
| `/api/activity?days=30`                          | 查看审计日志权限，返回所选期间的登录和活动统计及最近五条事件                     |
| `/audit`、`/api/audit`                           | 具有查看审计日志权限的账号可以访问                                               |
| `/api/users`、`/api/member?id=...`、`/api/roles` | 服务端分别校验成员、角色读取权限                                                 |
| `/api/export`                                    | 同源 POST，校验会话范围和导出成员权限，按选中项或全部筛选结果生成 CSV            |
| `/api/manage`                                    | 同源 POST，校验当前会话、表单所属权限范围及具体操作权限                          |

所有登录用户都能从侧栏账号菜单或全局搜索进入个人中心。个人资料更新不需要成员查看权限。邮箱和角色只读，头像可选姓名缩写、五种预设图标或上传自己的 JPG、PNG、WebP 图片（最多 5 MB）。选择图片后点击「保存资料」，服务端自动校正方向、居中裁剪并仅保存 256 × 256 WebP。换回预设或替换图片会删除旧头像。本人和有查看成员权限的账号可读取头像，无需文件管理权限。设备名称根据浏览器提供的信息推断，同一设备可能有多个登录会话。撤销其他会话后，该会话的下一次请求将被拒绝。当前会话通过账号菜单退出。

每个账号分配一个角色，内置角色不可编辑。自定义角色按功能模块分组勾选。选择操作会自动包含对应查看权限，取消查看会清空该组。仅勾选「编辑成员资料」即可查看和编辑普通成员，列表不显示「新增成员」，新增接口也会拒绝请求。

- 新增、编辑资料、导出、启用、停用、重置密码和分配角色分别授权。仅有新增权限时，新账号默认为只读成员。停用和重置密码会撤销已有会话。
- 禁止给自己分配角色、启停本人账号或重置本人密码。自定义角色不能管理内置管理员。分配角色、重置密码和修改角色时，目标角色的权限必须在本人授权范围内，不能编辑本人所属角色或授予自己没有的权限。
- 页面使用 [Can 和 usePermission](src/components/permission/Can.tsx) 判断控件可见性与禁用状态。`<Can permission="users.create">` 控制新增入口，`any` 和 `all` 分别要求满足任一权限和全部权限。服务端对每项操作独立校验。

在 [权限定义](src/lib/access.ts) 维护权限标识和页面映射。服务端每次读取都按权限裁剪数据，写入时以数据库当前授权为准。权限变化或账号切换后，旧表单会被拒绝。账号变更由浏览器同源窗口广播。页面静置时不轮询会话。窗口重新聚焦、页面切回前台或前台网络恢复时复核会话，变化后重新加载并丢弃旧标签和草稿。会话到期时自动刷新。

## 业务页面

成员、角色、审计日志共用 [DataTable](src/components/data-table/DataTable.tsx)。输入关键词、切换筛选或点击列头会在服务端重新查询。筛选和排序回到第一页。每页显示 10 条，刷新按钮保留当前条件。成员详情按 ID 单独读取，概览统计覆盖整张成员表。

在「视图」中调整显示列、列宽（96–640 像素，留空自动分配）和行密度。布局按账号与表格保存在当前浏览器。输入名称可以保存或更新视图，点击名称应用，恢复默认不会删除命名视图。

- 启用和停用各自授权，单个与当前页批量操作共用对应权限。翻页、搜索、筛选和排序会清空选择。确认框只列出需要变更的账号，跳过本人。成员或状态变化时整批取消，成功后逐人记录审计日志。
- 有导出权限的账号可导出选中成员或全部筛选结果，沿用当前排序。单次最多 5,000 条，超限请缩小筛选范围。CSV 固定包含姓名、邮箱、简介、角色和状态，隐藏表格列不会改变导出字段。

列表接口返回 `{ rows, total, page, size }`。例如 `GET /api/users?filter=active&q=example&sort=name&direction=asc&page=2&size=10`。页码从 1 开始，支持每页 5、10、20 或 50 条，排序方向为 `asc` 或 `desc`。筛选值默认为 `all`，排序字段和筛选值在[查询定义](src/server/tables.ts)中按表限制。

| 列表     | 筛选                 | 排序字段                                     |
| -------- | -------------------- | -------------------------------------------- |
| 成员     | `active`、`disabled` | `created`、`name`、`email`、`role`、`status` |
| 角色     | `builtin`、`custom`  | `name`、`builtin`                            |
| 审计日志 | `success`、`failure` | `time`、`actor`、`action`、`success`         |

[账户表单](src/components/account-form/AccountForm.tsx)中，`SubmitForm` 负责提交状态、失败重试和防重复提交，`ManageForm` 附加会话范围与业务操作，`ManageDialog` 提供弹窗。停用账号、重置密码需确认。服务端仍会校验所有字段和权限。

登录、成员、角色、个人资料和密码表单共用 [Valibot 规则](src/lib/forms.ts)。[useForm](src/components/account-form/useForm.ts) 在提交时检查输入、聚焦首个错误字段，失败后随输入重新校验。服务端重新解析原始表单并执行权限和唯一性检查。字段错误通过 HTTP 400 的 `fields` 返回，内容只包含字段名和提示，不回传原始输入。修改密码需要提交 `currentPassword`、`password` 和 `confirmPassword`。

概览的活动统计和 CSV 使用 `audit.read` 权限。可选择近 7、14、30 天，默认 30 天。按北京时间从首日零点统计到查询时刻，上期截止到相同时间。上期为零时显示增加的数量。成功登录按成功的登录记录计次，登录账号按整个期间的账号 ID 去重。审计事件包含成功和失败的全部记录，近期活动按时间和记录 ID 倒序展示。点击截止时间可刷新统计。

CSV 使用当前图表的同一份数据，包含日期、成功登录次数、当日去重登录账号数和审计事件数。无事件的日期补零。同一账号跨天登录会在多日出现，因此每日账号数相加可能高于期间去重总数。

审计页面按北京时间展示。审计表保存操作者的 ID 和姓名、时间、操作名称、对象和结果。登录失败显示「未登录」，不保存尝试使用的邮箱、密码、会话令牌或原始表单。登录、退出、改密、个人资料修改、会话撤销及成员和角色变更会记录结果。日志保存在同一个数据库中，尚未自动清理或外部归档。应按实际留存要求管理数据和备份。

## 文件管理

在 `/files` 按文件名搜索、上传、预览、下载和删除文件。单个文件最多 10 MB，图片最多 2500 万像素，支持静态 JPG、PNG、WebP 和 UTF-8 TXT 预览。文本预览限前 64 KB。PDF 可上传和下载。下载保留原件，请仅打开来源可信的文件。

- `files.read` 允许查看、预览和下载本人文件。`files.upload`、`files.delete` 分别控制上传和删除。`files.all` 将查看和已授权的删除操作扩展到所有成员的文件。文件列表不包含头像。
- [存储适配器](src/server/files/storage.ts)使用 PostgreSQL 的 `bytea` 保存内容及预览图，随数据库一起备份和恢复。部署前执行 `pnpm db:migrate`，反向代理的请求体上限建议至少 11 MB。上传量大时需评估数据库和备份空间。
- 列表使用 `GET /api/files`，预览使用 `GET /api/file?id=…`，下载追加 `&download=1`。服务端按当前账号重新授权。上传和删除通过 `POST /api/manage` 提交并写入审计日志。

## 系统管理

- **菜单管理** `/menus` 使用 `menus.read` 查看配置，使用 `menus.edit` 编辑整个工作区的菜单。默认平铺，支持分组、排序、重命名、选择图标和隐藏入口。删除分组会把菜单移回未分组。恢复默认后仍需保存。当前页面保存后立即更新，其他会话刷新后生效。隐藏只影响侧栏和全局搜索，直接访问和接口仍按角色鉴权。
- **字典管理** `/dictionaries` 支持新增、编辑、启停、排序选项和删除空字典。编码和选项值保存后不可修改。登录后可通过 `GET /api/options?code=notice_type` 读取启用的业务选项，按排序值升序返回 `{label, value}` 列表。字典供所有登录成员使用，不要存放敏感数据。管理、删除分别授权。
- **系统参数** `/settings` 管理新增成员和导出成员两个全局开关，默认开启。关闭后服务端立即拒绝新的对应操作，其他会话刷新后同步按钮状态。开启不改变角色权限。保留每次修改的操作者、时间和目标值，界面显示最近 100 条。
- **通知公告** `/notices` 所有登录成员可查看发给全员或自己当前角色的公告。具备发布权限的成员可选择多个角色、查看自己发出的公告并撤回。公告分类来自内置字典 `notice_type`，保留发布时的分类名称。点击「标为已读」记录本人首次确认时间。页面可手动刷新，不轮询。公告和参数记录使用北京时间。

## 工作区标签页

标签栏溢出时可用鼠标滚轮横向滚动，触控板支持原生横滑。拖动标签时相邻项会让出位置，按 Esc 可取消。系统开启减少动态效果时，标签的进出和移位动画会关闭。

概览始终固定在首位。右键单击标签、按 Shift+F10 或轻触「…」可刷新单页、固定或取消固定、关闭当前标签、其他标签或右侧标签。批量关闭会跳过固定项。方向键移动焦点，回车或空格切换，Delete 或鼠标中键点击标签卡片可关闭普通标签。单独关闭当前标签后选中左侧标签。

切换标签保留表单、筛选和滚动位置。圆点表示有未保存的修改，关闭或刷新涉及草稿的页面时会统一确认，提交中的页面暂时不能关闭或刷新。

默认缓存 10 个已挂载页面。超限时优先释放最久未访问的普通页面，保留标签入口，再次访问时重新加载。当前页、固定页、有草稿或正在提交的页面不会自动释放。如果所有页面都受保护，允许暂时超限。

拖动标签或聚焦后按 `Alt + Shift + ←/→` 可在固定区或普通区内排序。点击顶栏搜索按钮或按 `Ctrl + K`（macOS 为 `⌘ + K`）打开页面搜索，使用方向键和回车跳转，Esc 先清空关键词，空输入时关闭。选择已打开的标签会保留草稿。

浏览器按账号保存前 50 个标签的路径、顺序、固定状态和最近访问的 8 个路径。刷新时优先访问当前网址，按最新权限恢复其他标签，成员详情经服务端校验后恢复。查询参数、成员姓名、页面内容和草稿不会写入本地存储。退出登录或授权变更时清空内存中的工作区。

新增可缓存页面时，在文件路由的 `route.info.page` 中声明页面标识，路由负责预加载和文档标题。在 [页面注册表](src/pages/workspace.tsx) 中提供路径和视图，在 [菜单定义](src/lib/menu.ts) 中登记默认标题和图标，在 `pagePermission` 中声明访问权限，使用本次匹配的参数创建页面实例。未注册的路由仍由默认路由出口展示。

## 样式与检查

| 浮层组件                                                   | 适用场景和用法                                                                                                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Toast](src/components/toast/Toast.tsx)                    | 工作区只挂载一个 `Toaster`。在操作完成后调用 `toast.success('已保存')`，也支持 `info`、`warning`、`error` 和带操作按钮的提示。字段校验仍在表单内展示。 |
| [Popover](src/components/popover/Popover.tsx)              | 图标选择等轻量操作。使用 `PopoverTrigger` 打开，`PopoverContent` 定位，`PopoverClose` 完成选择。                                                       |
| [Sheet](src/components/sheet/Sheet.tsx)                    | 侧边面板，默认从末端滑入。移动端导航用 `side="start"`，已有关闭入口时给 `SheetContent` 设置 `showCloseButton={false}`。                                |
| [ContextMenu](src/components/context-menu/ContextMenu.tsx) | 用 `ContextMenuTrigger` 包住右键或长按目标。可增加 `ContextMenuButton`，让触屏和键盘用户打开同一份菜单。                                               |

[Dialog](src/components/dialog/Dialog.tsx) 组合使用 `DialogTrigger`、`DialogContent`、`DialogHeader`、`DialogTitle`、`DialogDescription` 和 `DialogFooter`。内容区支持 `sm`、`default` 和 `lg` 三种尺寸。自定义关闭入口时设置 `showCloseButton={false}`。表单继续使用 `ManageDialog` 管理提交与草稿。

[AlertDialog](src/components/alert-dialog/AlertDialog.tsx) 用于需要明确确认的操作，搭配 `AlertDialogCancel` 和 `AlertDialogAction`。需要等待确认结果时可参考 [放弃修改确认框](src/components/workspace/DiscardDialog.tsx)。

[Select](src/components/select/Select.tsx) 基于 ui-sdk。简单列表使用 `<Select items={items} name="role"><SelectOptions items={items} label="角色" /></Select>`，每项包含 `value`、`label` 和可选的 `disabled`。已有 `FieldLabel` 时可省略 `label`。分组列表可组合 `SelectTrigger`、`SelectValue`、`SelectContent`、`SelectGroup`、`SelectLabel`、`SelectItem` 和 `SelectSeparator`。触发器支持 `size="sm"`。弹层默认将选中项与触发器对齐。需要沿触发器边缘展开时，使用 `<SelectContent alignItemWithTrigger={false}>`。

- UnoCSS 使用 Wind4 和本地 shadcn 预设，支持 `bg-primary`、`text-muted-foreground`、`border-border` 等语义工具类。[本地预设](uno-preset-shadcn.ts)内置 [shadcn Neutral](https://ui.shadcn.com/docs/theming)，[uno.config.ts](uno.config.ts) 覆盖项目配色。顶栏可选择亮色、暗色或跟随系统，默认暗色。选择保存在当前浏览器的 `dashboard-theme` Cookie 中。跟随系统时由 CSS 的 `color-scheme` 和 `light-dark()` 实时匹配系统偏好。
- `pnpm lint` 使用 Oxlint 和 tsrs 执行类型感知检查，包含 Solid 2 规则、`typescript/no-deprecated` 和禁止行尾分号的 `@stylistic/semi`。
- `pnpm typecheck` 使用 `tsrs --noEmit` 独立检查类型。
- `pnpm format` 用 Oxfmt 整理代码，`pnpm format:check` 验证格式。生成的路由和环境类型随模板工具再生成。
- `pnpm check` 依次运行 lint、格式检查、类型检查和测试。

### 滚动边缘渐隐

[scroll-fade](https://ui.shadcn.com/docs/utils/scroll-fade) 已内置在本地 UnoCSS 预设。将 `scroll-fade-x` 加到横向滚动容器，纵向用 `scroll-fade` 或 `scroll-fade-y`。只渐隐一侧可用 `scroll-fade-t/b/l/r` 或随文字方向变化的 `scroll-fade-s/e`。

默认深度为容器的 12%，最多 40px。可用 `scroll-fade-8`、`scroll-fade-[15%]` 或 `scroll-fade-e-6` 等工具类调整。CSS 变量 `--scroll-fade-reveal` 控制渐隐完全显现所需的滚动距离，默认 96px。`scroll-fade-none` 关闭遮罩。浏览器不支持滚动时间线时使用静态渐隐。

### 扩展主题

在 `uno.config.ts` 的 `presetShadcn` 参数中修改或追加颜色。每个键同时生成 CSS 变量和 UnoCSS 语义色，可以在组件里使用 `bg-warning text-warning-foreground`、`border-warning/50`，也可以在普通 CSS 里使用 `var(--warning)`。单色直接填 CSS 色值，亮暗双色用 `light-dark(亮色, 暗色)`。

```ts
presetShadcn({
  radius: '0.625rem',
  colors: {
    warning: 'light-dark(#fef3c7, #451a03)',
    'warning-foreground': 'light-dark(#78350f, #fef3c7)',
  },
})
```

`radius` 对应 `--radius`，控制 `rounded-sm` 到 `rounded-4xl` 七档圆角，默认依次为 6、8、10、14、18、22、26px（根字号 16px）。在局部容器覆盖同名 CSS 变量即可调整子元素的语义色。

## PostgreSQL 与 Drizzle

应用使用 node-postgres 连接池，Better Auth 和业务查询共用 [Drizzle 表定义](src/server/schema.ts)。修改表定义后运行 `pnpm db:generate`，审阅并提交 [迁移文件](drizzle)。在发布前备份数据库，使用有建表权限的账号运行一次 `pnpm db:migrate`。应用启动不会自动改表。旧版 SQLite 文件请单独保留，迁移命令只管理 PostgreSQL 表结构，不会导入历史数据。

服务端测试需要 PostgreSQL、可创建临时库的专用测试账号以及与服务端匹配的 `pg_dump` 和 `pg_restore`。在终端设置 `TEST_DATABASE_URL`，例如 `postgresql://localhost:5432/postgres`。测试会为每个用例创建随机命名的临时库，结束后删除。请勿使用生产实例。[GitHub Actions](.github/workflows/ci.yml) 使用独立 PostgreSQL 服务执行迁移、检查、测试和构建。

## 部署

1. 安装 Node.js 24 和 pnpm 12，在项目根目录运行 `pnpm install --frozen-lockfile`。
2. 通过进程环境或仅服务账号可读的 `.env` 设置 `SESSION_SECRET`、`BETTER_AUTH_URL` 和 `DATABASE_URL`。密钥按「本地开发」生成并独立保管。
3. 执行 `pnpm check` 和 `pnpm build`。保留项目运行依赖、脚本、源码、`drizzle` 和 `dist`。运行 `pnpm db:migrate` 后，仅全新空库需要执行 `pnpm admin:init admin@example.com`，请替换为真实邮箱。
4. 在进程管理器中以项目目录为工作目录运行 `HOST=127.0.0.1 PORT=3000 pnpm start`，设置异常重启。反向代理通过 HTTPS 转发到本地 3000 端口，保留外部 Host 和 Origin，覆盖客户端提供的转发头。静态文件服务只允许公开 `dist/client`。
5. 从外部地址检查登录、成员查询、角色与日志权限和退出。

## 在线备份与恢复演练

使用独立的应用数据库。安装 PostgreSQL 客户端工具后，`pnpm db:backup` 从 `DATABASE_URL` 导出整个数据库的自定义格式快照，包含密码哈希和审计数据，排除登录会话数据，拒绝覆盖已有文件。限制备份目录权限并加密保存。

```sh
pnpm db:backup /srv/dashboard/backups/before-upgrade.dump
# 在环境中将 RESTORE_DATABASE_URL 指向新建空库
pnpm db:restore /srv/dashboard/backups/before-upgrade.dump
```

只恢复可信快照。恢复命令使用独立的 `RESTORE_DATABASE_URL`，以单个事务执行。先在隔离环境用相同版本重新登录并核对成员、权限、审计记录。正式切换前暂停写入，保存最新快照并恢复到新库，核对后更新 `DATABASE_URL` 并重启。保留原库以便回滚，恢复点之后的写入不会自动合并。
