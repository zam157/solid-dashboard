# Solid Dashboard

基于 [Solid 2 全栈模板](https://github.com/solidjs/templates/tree/331a9bd96a7b1103e3fe1e037c41551445793844/solid-v2/fullstack) 搭建，UnoCSS 接入参考 [with-unocss 模板](https://github.com/solidjs/templates/tree/331a9bd96a7b1103e3fe1e037c41551445793844/solid-v2/with-unocss)。

## 本地开发

使用 Node.js 24+ 和 pnpm 11。首次运行时生成一个本地会话密钥。

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env
```

运行 `openssl rand -base64 32`，将输出填入 `.env` 的 `SESSION_SECRET`，再执行 `pnpm dev`。默认访问 <http://localhost:3000>。

| 路径         | 功能                               |
| ------------ | ---------------------------------- |
| `/`          | 数据概览、演示登录与退出           |
| `/users`     | 成员列表                           |
| `/users/:id` | 成员详情，登录演示账号后可修改姓名 |
| `/api/users` | 示例成员 JSON                      |

演示账号可直接选择。数据保存在服务端内存中，重启会重置。这个会话流程用于验证 SSR、服务端查询、表单提交和数据刷新；正式使用需要接入真实账号认证和持久化存储。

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

构建生成 `dist/client` 和 `dist/server/node.js`。部署时在 Node 服务的环境中配置 `SESSION_SECRET`。如需修改应用名称，在构建前设置 `VITE_APP_NAME`。文件路由位于 `src/routes`，服务端数据和会话实现位于 `src/server`。
