// =============================================================================
// Root Layout — подключаем Telegram WebApp SDK и глобальные стили
// =============================================================================

import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'CRISPLY',
  description: 'WE ARE CRISPLY — специальный кофе и печенье ручной работы',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        {/* Официальный Telegram WebApp SDK */}
        <script src="https://telegram.org/js/telegram-web-app.js" />
      </head>
      <body>{children}</body>
    </html>
  )
}
