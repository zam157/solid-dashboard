import { getRequestEvent } from '@solidjs/web'

export type Theme = 'light' | 'dark' | 'system'

export function getTheme(): Theme {
  const value = import.meta.env.SSR
    ? getRequestEvent()
        ?.request.headers.get('cookie')
        ?.match(/(?:^|;\s*)dashboard-theme=([^;]+)/)?.[1]
    : document.documentElement.dataset.theme
  return value === 'light' || value === 'system' ? value : 'dark'
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.cookie = `dashboard-theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`
}
