import { buttonVariants } from '../button/Button'
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  createConfirm,
} from '@ui-sdk/solid/alert-dialog'

export function createDiscardDialog() {
  const confirm = createConfirm<string>()
  function DiscardDialog() {
    return (
      <AlertDialog controller={confirm.controller}>
        <AlertDialogContent<string> class="form-dialog panel p-5 shadow-xl">
          {(state) => (
            <>
              <AlertDialogTitle class="text-base font-semibold">
                放弃未保存的修改？
              </AlertDialogTitle>
              <AlertDialogDescription class="muted mt-2 break-words text-sm">
                {state.payload} 中的修改尚未保存，继续操作将丢失这些内容。
              </AlertDialogDescription>
              <div class="mt-5 flex justify-end gap-2">
                <AlertDialogClose class={buttonVariants({ variant: 'outline' })}>
                  取消
                </AlertDialogClose>
                <AlertDialogClose
                  class={buttonVariants({})}
                  value="confirm"
                  data-agent-confirm="放弃未保存的修改"
                >
                  放弃修改
                </AlertDialogClose>
              </div>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    )
  }
  return { confirm, DiscardDialog }
}
