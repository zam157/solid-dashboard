import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  toast,
} from '@ui-sdk/solid/toast'
import { buttonVariants } from '../button/Button'
import './toast.css'

export { toast }

const icons = {
  default: 'i-lucide-bell',
  success: 'i-lucide-circle-check text-positive',
  error: 'i-lucide-circle-x text-destructive',
  warning: 'i-lucide-triangle-alert',
  info: 'i-lucide-info',
  loading: 'i-lucide-loader-circle motion-safe:animate-spin',
}

export function Toaster() {
  return (
    <ToastRegion
      aria-label="操作提示"
      toaster={toast}
      side="bottom"
      align="end"
      maxVisible={3}
      expanded
      class="toaster"
    >
      {(entry) => (
        <Toast class="toast flex items-center gap-3 rounded-xl border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
          <span aria-hidden="true" class={['size-4 shrink-0', icons[entry.type ?? 'default']]} />
          <div class="min-w-0 flex-1 break-words">
            <ToastTitle class="font-medium" />
            <ToastDescription class="muted text-xs" />
          </div>
          <ToastAction class={buttonVariants({ size: 'sm' })} />
          <ToastClose
            aria-label="关闭提示"
            class={buttonVariants({
              size: 'icon',
              variant: 'ghost',
              class: 'shrink-0 text-muted-foreground',
            })}
          >
            <span aria-hidden="true" class="i-lucide-x size-4" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  )
}
