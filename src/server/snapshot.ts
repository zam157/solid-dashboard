import { chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'

export async function snapshot(source: string, destination: string, mode: 'backup' | 'restore') {
  const target = resolve(destination)
  if (['', '-wal', '-shm', '-journal'].some((suffix) => existsSync(target + suffix)))
    throw new Error('目标文件或日志已存在，请指定新的数据库路径')
  const parent = dirname(target)
  mkdirSync(parent, { recursive: true, mode: 0o700 })
  const directory = mkdtempSync(join(parent, '.snapshot-'))
  const temp = join(directory, 'copy.sqlite')
  try {
    const db = new DatabaseSync(source, { readOnly: true })
    try {
      await backup(db, temp)
    } finally {
      db.close()
    }
    const copy = new DatabaseSync(temp)
    try {
      if (
        copy.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok' ||
        copy.prepare('PRAGMA foreign_key_check').get()
      )
        throw new Error('数据库完整性检查失败')
      for (const table of ['user', 'account', 'session', 'dashboard_role']) {
        if (!copy.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table))
          throw new Error('缺少应用数据表')
      }
      if (mode === 'restore') copy.exec('DELETE FROM session')
      copy.exec('PRAGMA journal_mode=DELETE')
    } finally {
      copy.close()
    }
    chmodSync(temp, 0o600)
    // Publish only a completed snapshot, without replacing an existing file.
    linkSync(temp, target)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
