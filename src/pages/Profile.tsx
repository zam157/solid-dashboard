import { Badge } from '../components/badge/Badge'
import { schemas } from '../lib/forms'
import { DashboardPanel, PageHeader } from '../components/dashboard/Dashboard'
import {
  ManageForm,
  SubmitForm,
  TextField,
  PasswordField,
} from '../components/account-form/AccountForm'
import MemberAvatar from '../components/member/MemberAvatar'
import AvatarPicker from '../components/profile/AvatarPicker'
import Devices from '../components/profile/Devices'
import { useWorkspace } from '../lib/workspace'

export default function Profile() {
  const { state } = useWorkspace()
  const actor = () => state().actor
  return (
    <div class="grid min-w-0 gap-4">
      <PageHeader title="个人中心" />
      <div class="grid min-w-0 gap-4 lg:grid-cols-2">
        <DashboardPanel title="个人资料">
          <div class="grid min-w-0 gap-4 p-4 lg:p-5">
            <div class="flex min-w-0 items-center gap-3">
              <MemberAvatar name={actor().name} image={actor().image} large />
              <div class="min-w-0">
                <p class="truncate font-medium">{actor().name}</p>
                <p class="muted truncate text-sm">{actor().email}</p>
              </div>
              <Badge variant="outline" class="ml-auto">
                <span class="max-w-30 truncate">{actor().role.name}</span>
              </Badge>
            </div>
            <ManageForm action="profile" label="保存资料">
              <AvatarPicker name={actor().name} image={actor().image} />
              <TextField label="姓名" name="name" value={actor().name} />
              <TextField label="简介" name="title" value={actor().title} max={120} optional />
            </ManageForm>
          </div>
        </DashboardPanel>
        <DashboardPanel title="修改密码">
          <div class="p-4 lg:p-5">
            <SubmitForm schema={schemas.password} path="/api/password" label="修改密码" secondary>
              <input type="hidden" name="scope" value={actor().scope} />
              <TextField
                label="当前密码"
                type="password"
                name="currentPassword"
                max={128}
                autocomplete="current-password"
              />
              <PasswordField />
              <TextField
                label="确认新密码"
                type="password"
                name="confirmPassword"
                max={128}
                autocomplete="new-password"
              />
              <p class="muted text-xs leading-relaxed">
                修改后将退出其他设备并重新加载工作区，请先保存其他页面的修改。
              </p>
            </SubmitForm>
          </div>
        </DashboardPanel>
      </div>
      <Devices />
    </div>
  )
}
