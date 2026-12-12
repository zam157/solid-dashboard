import { query } from '@solidjs/router'

export interface TrafficDay {
  date: string
  views: number
  visitors: number
}

export const getDemoTraffic = query(async (): Promise<TrafficDay[]> => {
  'use server'
  // Two consecutive 30-day periods ending yesterday, using the dashboard's UTC+8 calendar.
  const views = [
    320, 418, 378, 305, 461, 525, 362, 293, 330, 385, 434, 506, 426, 332, 360, 460, 542, 414, 363,
    478, 411, 367, 401, 597, 512, 455, 563, 539, 413, 472, 302, 375, 338, 465, 540, 428, 362, 473,
    408, 488, 644, 592, 432, 386, 537, 506, 593, 695, 576, 427, 472, 398, 564, 618, 522, 599, 746,
    657, 593, 702,
  ]
  const day = 86400000
  const today = Math.floor((Date.now() + 8 * 3600000) / day)
  return views.map((count, i) => ({
    date: new Date((today - views.length + i) * day).toISOString().slice(0, 10),
    views: count,
    visitors: Math.round(count * [0.56, 0.62, 0.48, 0.53, 0.6, 0.51, 0.46][i % 7]),
  }))
}, 'demo-traffic')

export function trafficReport(history: TrafficDay[], days: number) {
  const current = history.slice(-days)
  const previous = history.slice(-days * 2, -days)
  function metrics(rows: TrafficDay[]) {
    return {
      views: rows.reduce((sum, row) => sum + row.views, 0),
      visitors: rows.reduce((sum, row) => sum + row.visitors, 0) / rows.length,
    }
  }
  return { current, totals: metrics(current), previous: metrics(previous) }
}

export function trafficCsv(rows: TrafficDay[]) {
  const lines = rows.map((row) => [row.date, row.views, row.visitors].join(','))
  return (
    'data:text/csv;charset=utf-8,' +
    encodeURIComponent('\uFEFF日期,访问量,独立访客\r\n' + lines.join('\r\n'))
  )
}
