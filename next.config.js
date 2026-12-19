/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    serverActions: {
      bodySizeLimit: '500mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    return { beforeFiles: [{ source: '/uploads/:filename', destination: '/api/uploads/:filename' }] };
  },
  async headers() {
    return [
      {
        source: '/data-deletion',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self' https://www.facebook.com",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
