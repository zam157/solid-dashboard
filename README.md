# Solid Dashboard

基于 [Solid 2 全栈模板](https://github.com/solidjs/templates/tree/331a9bd96a7b1103e3fe1e037c41551445793844/solid-v2/fullstack) 搭建，UnoCSS 接入参考 [with-unocss 模板](https://github.com/solidjs/templates/tree/331a9bd96a7b1103e3fe1e037c41551445793844/solid-v2/with-unocss)。

## 本地开发

使用 Node.js 24+ 和 pnpm 11。首次运行时安装依赖，复制环境配置并生成会话密钥。

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

将随机值写入本地 `.env` 的 `SESSION_SECRET`。用自己的邮箱替换示例邮箱，在项目根目录执行下列命令。

```sh
pnpm admin:init admin@example.com
pnpm dev
```

初始化命令仅供空库使用，自动完成迁移并在终端显示一次随机密码。也可在运行该命令时通过进程环境传入 `ADMIN_PASSWORD`（12 至 128 个字符），不要把密码写进仓库或共享日志。默认打开 <http://localhost:3000>，登录后在「概览 → 当前账号 → 修改我的密码」更换密码。

| 配置项            | 用途                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`  | 至少 32 字符的随机密钥，传给 Better Auth。替换后原登录会话失效                                              |
| `BETTER_AUTH_URL` | 浏览器实际访问的来源，默认 `http://localhost:3000`。协议、域名、端口须匹配。反向代理部署使用外部 HTTPS 地址 |
| `DATABASE_PATH`   | SQLite 文件，默认 `.data/dashboard.sqlite`。生产部署指定持久卷上的绝对路径，初始化命令和应用使用同一路径    |
| `VITE_APP_NAME`   | 可选，构建时确定应用名称                                                                                    |

## 账号与权限

使用 Better Auth 服务端 API 和 Admin 插件，登录方式为邮箱和密码。前端使用 Solid 2 与 ui-sdk，未引入面向 Solid 1 的可选客户端适配器。没有公开注册或演示登录入口。登录会话有效期固定为 7 天，登录限流记录存入 SQLite。已登录页面和接口响应使用 `private, no-store`。

| 路径                                         | 访问范围                                                                         |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `/`                                          | 登录后可查看概览、当前账号和修改密码。流量曲线及 CSV 仍为演示数据                |
| `/users`、`/users/:id`                       | 具有查看成员权限的角色可搜索成员和查看详情。编辑权限允许修改非管理员的姓名、简介 |
| `/roles`                                     | 具有查看角色权限的账号可查看角色列表。管理员可新增、修改自定义角色               |
| `/api/login`、`/api/logout`、`/api/password` | 同源 POST，改密需要当前密码。改密会撤销其他会话                                  |
| `/api/session`                               | 返回当前会话与权限的指纹，未登录返回 null                                        |
| `/api/users`、`/api/roles`                   | 服务端分别校验成员、角色读取权限                                                 |
| `/api/manage`                                | 同源 POST，校验当前会话、表单所属权限范围及具体操作权限                          |

每个账号分配一个角色。内置管理员和只读成员不可编辑。管理员可在成员页创建账号、分配角色、停用或启用账号、重置他人密码。禁止给自己降权或停用自己。停用和重置密码会撤销目标账号的已有会话。自定义角色仅允许分配查看成员、编辑成员资料、查看角色三项权限。编辑成员资料自动包含查看成员。

在 [权限定义](src/lib/access.ts) 维护权限标识和页面映射。服务端每次读取都按权限裁剪数据，写入时以数据库当前授权为准。权限变化或账号切换后，旧表单会被拒绝。账号变更由浏览器同源窗口广播，前台页面每 15 秒、窗口重新聚焦或切回前台时也会复核会话，变化后重新加载并丢弃旧标签和草稿。

## 工作区标签页

概览固定在首位，访问成员列表或成员详情会按路径打开标签页。再次打开同一路径会选中已有标签。方向键移动焦点，回车或空格切换，Delete 或关闭按钮关闭标签。关闭当前标签时选中左侧标签。

页面首次访问时加载。切换时保留已挂载的视图、表单输入、筛选和滚动位置，关闭时释放。刷新浏览器会清空内存中的标签和草稿，按当前网址重新加载。退出登录后，所有已打开的页面都会卸载。

新增可缓存页面时，在文件路由的 `route.info.page` 中声明页面标识，路由负责预加载和文档标题。在 [页面注册表](src/pages/workspace.tsx) 中提供图标、标题和视图，使用本次匹配的参数创建页面实例。未注册的路由仍由默认路由出口展示。

## 样式与检查

- UnoCSS 使用 Wind4 和本地 shadcn 预设，支持 `bg-primary`、`text-muted-foreground`、`border-border` 等语义工具类。Neutral 配色和 `.dark` 变量集中在 `src/theme.css`，复杂选择器写在普通 CSS 中。
- `pnpm lint` 运行 Oxlint，包含 Solid 2 规则和禁止行尾分号的 `@stylistic/semi`。
- `pnpm format` 用 Oxfmt 整理代码，`pnpm format:check` 验证格式。生成的路由和环境类型随模板工具再生成。
- `pnpm check` 依次运行 lint、格式检查、类型检查和测试。

## 生产构建

```sh
pnpm build
pnpm start
```

构建生成 `dist/client` 和 `dist/server/node.js`。单实例部署应使用 HTTPS，设置上表的服务端变量，保留运行依赖并持久化数据库目录。代理应覆盖客户端提供的转发头，按部署环境配置可信客户端 IP。禁止静态服务暴露数据库目录和环境文件。

首次访问数据库时，Better Auth 对自身表执行迁移，应用按 SQLite 的 `user_version` 依次应用 [业务表迁移](src/server/database.ts)。升级前备份数据库，运行时使用 SQLite 在线备份，或停止服务后备份整个数据库目录。测试使用独立临时库。
