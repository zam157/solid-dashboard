import { snapshot } from '../src/server/snapshot.ts'

const [mode, filename, extra] = process.argv.slice(2)
if ((mode !== 'backup' && mode !== 'restore') || !filename || extra)
  throw new Error('用法：pnpm db:backup 备份文件 或 pnpm db:restore 备份文件')
const key = mode === 'restore' ? 'RESTORE_DATABASE_URL' : 'DATABASE_URL'
const url = process.env[key]
if (!url) throw new Error('请配置 ' + key)
await snapshot(url, filename, mode)
console.log(mode === 'restore' ? '恢复完成' : '备份完成', filename)
