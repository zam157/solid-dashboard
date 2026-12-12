import { HydrationScript } from '@solidjs/web'
import type { ParentProps } from 'solid-js'
import { env } from 'virtual:solid-env/client'

export default function Document(props: ParentProps) {
  return (
    <html class="dark" lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{env.VITE_APP_NAME}</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  )
}
