import { periods, type Period } from '../../lib/activity'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/solid/segmented-control'
import { For } from 'solid-js'

export default function PeriodPicker(props: { days: Period; onChange: (days: Period) => void }) {
  return (
    <SegmentedControl
      aria-label="活动统计范围"
      class="period-picker inline-flex rounded-lg"
      value={String(props.days)}
      onValueChange={(value) => {
        const days = periods.find((days) => String(days) === value)
        if (days) props.onChange(days)
      }}
    >
      <For each={periods}>
        {(days) => (
          <SegmentedControlItem class="text-sm font-medium" value={String(days)}>
            近 {days} 天
          </SegmentedControlItem>
        )}
      </For>
    </SegmentedControl>
  )
}
