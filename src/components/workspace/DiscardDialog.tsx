import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  createConfirm,
} from '../alert-dialog/AlertDialog'

export function createDiscardDialog() {
  const confirm = createConfirm<string>()
  function DiscardDialog() {
    return (
      <AlertDialog controller={confirm.controller}>
        <AlertDialogContent<string> size="sm">
          {(state) => (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>放弃未保存的修改？</AlertDialogTitle>
                <AlertDialogDescription>
                  {state.payload} 中的修改尚未保存，继续操作将丢失这些内容。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction variant="destructive" data-agent-confirm="放弃未保存的修改">
                  放弃修改
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    )
  }
  return { confirm, DiscardDialog }
}
