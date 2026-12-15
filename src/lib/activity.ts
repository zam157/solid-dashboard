import type { AuditEvent } from './tables'

export const periods = [7, 14, 30] as const
export type Period = (typeof periods)[number]

interface Counts {
  logins: number
  accounts: number
}

export interface ActivityDay extends Counts {
  date: string
  events: number
}

export interface ActivityReport {
  days: Period
  asOf: number
  current: Counts
  previous: Counts
  rows: ActivityDay[]
  recent: Pick<AuditEvent, 'id' | 'actor' | 'action' | 'time' | 'success'>[]
}

export function activityCsv(rows: ActivityDay[]) {
  const lines = rows.map((row) => [row.date, row.logins, row.accounts, row.events].join(','))
  return (
    'data:text/csv;charset=utf-8,' +
    encodeURIComponent(
      '\uFEFF日期（北京时间）,成功登录次数,当日登录账号数,审计事件数\r\n' + lines.join('\r\n'),
    )
  )
}
