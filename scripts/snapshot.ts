import { snapshot } from '../src/server/snapshot.ts'

const [mode, filename, destination] = process.argv.slice(2)
if (mode === 'backup' && filename && !destination) {
  await snapshot(process.env.DATABASE_PATH || '.data/dashboard.sqlite', filename, mode)
  console.log('备份完成，完整性检查通过', filename)
} else if (mode === 'restore' && filename && destination) {
  await snapshot(filename, destination, mode)
  console.log('已恢复到新文件，旧登录会话已清除', destination)
} else throw new Error('用法：pnpm db:backup 备份文件 或 pnpm db:restore 备份文件 新数据库文件')
