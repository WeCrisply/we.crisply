// Layout для панели баристы — отдельный заголовок страницы

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'CRISPLY — Панель баристы',
  robots: 'noindex, nofollow', // не индексировать в поисковиках
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
