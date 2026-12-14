import { PageHeader } from '../components/dashboard/Dashboard'
import DataTable from '../components/data-table/DataTable'

const timestamp = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'short',
  timeStyle: 'medium',
  hour12: false,
})

export default function Audit() {
  return (
    <div class="grid min-w-0 gap-4">
      <PageHeader title="审计日志" />
      <DataTable
        table="audit"
        label="审计日志"
        placeholder="搜索操作者、操作或对象"
        filters={{ all: '全部', success: '成功', failure: '失败' }}
        columns={[
          {
            label: '时间（北京时间）',
            sort: 'time',
            cell: (row) => (
              <time
                class="whitespace-nowrap tabular-nums"
                datetime={new Date(row.time).toISOString()}
              >
                {timestamp.format(row.time)}
              </time>
            ),
          },
          {
            label: '操作者',
            sort: 'actor',
            cell: (row) => (
              <span class="inline-block min-w-20 font-medium" title={row.actorId ?? undefined}>
                {row.actor}
              </span>
            ),
          },
          {
            label: '操作',
            sort: 'action',
            cell: (row) => <span class="whitespace-nowrap">{row.action}</span>,
          },
          {
            id: 'target',
            label: '对象',
            cell: (row) => (
              <span class="muted inline-block min-w-36" title={row.target}>
                {row.target.replace(/ \([a-zA-Z0-9-]{20,}\)$/, '')}
              </span>
            ),
          },
          {
            label: '结果',
            sort: 'success',
            cell: (row) => (
              <span class={['whitespace-nowrap text-xs', { 'text-destructive': !row.success }]}>
                {row.success ? '成功' : '失败'}
              </span>
            ),
          },
        ]}
      />
    </div>
  )
}
