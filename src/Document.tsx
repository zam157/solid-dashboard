import { HydrationScript } from '@solidjs/web'
import type { ParentProps } from 'solid-js'
import { env } from 'virtual:solid-env/client'
import { getTheme } from './lib/theme'

export default function Document(props: ParentProps) {
  return (
    <html data-theme={getTheme()} lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link
          rel="icon"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232049df'/%3E%3Cpath d='M11 8h10M9 11h14M8 14h16v10H8z' fill='none' stroke='white' stroke-width='2'/%3E%3C/svg%3E"
        />
        <title>{env.VITE_APP_NAME}</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  )
}
