import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ライブ文字起こし',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  )
}
