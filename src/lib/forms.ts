import * as v from 'valibot'
import { isAvatar, type AvatarKey } from './profile'

function required(label: string, max: number) {
  const message = '请输入' + label
  return v.pipe(
    v.string(message),
    v.trim(),
    v.nonEmpty(message),
    v.maxLength(max, label + '最多 ' + max + ' 个字符'),
  )
}

const name = required('姓名', 80)
const title = v.optional(
  v.pipe(v.string('请输入简介'), v.trim(), v.maxLength(120, '简介最多 120 个字符')),
  '',
)
const email = v.pipe(required('邮箱', 254), v.email('请输入有效的邮箱地址'), v.toLowerCase())
const role = required('角色', 80)
const password = v.pipe(
  v.string('请输入密码'),
  v.nonEmpty('请输入密码'),
  v.minLength(12, '密码至少 12 个字符'),
  v.maxLength(128, '密码最多 128 个字符'),
)
const roleName = required('角色名称', 32)

// Valibot reports omitted keys at the object level, before the individual field rules.
function formObject<const T extends v.ObjectEntries>(entries: T) {
  return v.object(entries, (issue) =>
    issue.path?.[0]?.key === 'confirmPassword' ? '请再次输入新密码' : '请填写此项',
  )
}

export const schemas = {
  dictionary: formObject({
    code: v.pipe(
      required('字典编码', 48),
      v.regex(/^[a-z][a-z0-9_]*$/, '以小写字母开头，可包含数字和下划线'),
    ),
    name: required('字典名称', 40),
  }),
  option: formObject({
    dictionary: required('字典编码', 48),
    value: required('选项值', 64),
    label: required('显示名称', 40),
    position: v.pipe(
      required('排序', 5),
      v.regex(/^\d{1,5}$/, '请输入 0 到 99999 的整数'),
      v.transform(Number),
    ),
  }),
  publish: formObject({ title: required('公告标题', 80), body: required('公告正文', 4000) }),
  login: formObject({ email, password }),
  create: formObject({ name, email, password, title, role: v.optional(role, 'user') }),
  edit: formObject({ name, title, role: v.optional(role) }),
  assign: formObject({ role }),
  profile: formObject({
    name,
    title,
    avatar: v.custom<AvatarKey | 'uploaded'>(
      (value) => value === 'uploaded' || isAvatar(value),
      '请选择预设头像',
    ),
  }),
  role: formObject({ name: roleName }),
  updateRole: formObject({ name: v.optional(roleName) }),
  reset: formObject({ password }),
  password: v.pipe(
    formObject({
      currentPassword: v.pipe(
        v.string('请输入当前密码'),
        v.nonEmpty('请输入当前密码'),
        v.maxLength(128, '当前密码最多 128 个字符'),
      ),
      password,
      confirmPassword: v.pipe(v.string('请再次输入新密码'), v.nonEmpty('请再次输入新密码')),
    }),
    v.forward(
      v.partialCheck(
        [['password'], ['confirmPassword']],
        (input) => input.password === input.confirmPassword,
        '两次输入的新密码不一致',
      ),
      ['confirmPassword'],
    ),
  ),
}

export type FormSchema = v.GenericSchema
export type FieldErrors = Record<string, string>

export class FormError extends Error {
  constructor(readonly fields: FieldErrors) {
    super(Object.values(fields)[0] ?? '请检查表单内容')
  }
}

// Read the first scalar value just like FormData.get. Repeated grants and IDs stay in FormData.
export function parseForm<S extends FormSchema>(schema: S, form: FormData): v.InferOutput<S> {
  const values: Record<string, FormDataEntryValue> = Object.create(null)
  form.forEach((value, key) => {
    values[key] ??= value
  })
  const result = v.safeParse(schema, values, { abortPipeEarly: true })
  if (result.success) return result.output
  const fields: FieldErrors = Object.create(null)
  for (const issue of result.issues) {
    const field = issue.path?.[0]?.key
    const key = typeof field === 'string' ? field : 'form'
    fields[key] ??= issue.message
  }
  throw new FormError(fields)
}
