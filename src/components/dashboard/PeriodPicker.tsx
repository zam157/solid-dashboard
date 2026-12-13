import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/solid/segmented-control'
import { For } from 'solid-js'

export default function PeriodPicker(props: { days: number; onChange: (days: number) => void }) {
  return (
    <SegmentedControl
      aria-label="访问统计范围"
      class="period-picker inline-flex rounded-md border border-input"
      value={String(props.days)}
      onValueChange={(value) => {
        if (value) props.onChange(Number(value))
      }}
    >
      <For each={[7, 14, 30]}>
        {(days) => (
          <SegmentedControlItem class="text-sm font-medium" value={String(days)}>
            近 {days} 天
          </SegmentedControlItem>
        )}
      </For>
    </SegmentedControl>
  )
}
