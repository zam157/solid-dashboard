import { PageHeader } from '../components/dashboard/Dashboard'
import type { ParentProps } from 'solid-js'

export default function UsersLayout(props: ParentProps) {
  return (
    <div class="grid gap-6">
      <PageHeader title="成员" />
      {props.children}
    </div>
  )
}
