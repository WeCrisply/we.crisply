/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  poweredByHeader: false,
  // Не запускать API-роуты во время сборки
  output: 'standalone',
  experimental: {
    missingSuspenseWithCSRBailout: false,
  },
}

export default nextConfig
