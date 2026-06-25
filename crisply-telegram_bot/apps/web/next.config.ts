import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Разрешаем загрузку изображений с внешних источников (Supabase Storage)
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  // Отключаем x-powered-by для безопасности
  poweredByHeader: false,
}

export default nextConfig
