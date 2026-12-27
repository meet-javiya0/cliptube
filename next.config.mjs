/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only the Docker image uses the standalone server.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  outputFileTracingRoot: import.meta.dirname,
  poweredByHeader: false,
  images: { unoptimized: true },
  async redirects() {
    return [{ source: '/', destination: '/video-clipper', permanent: false }];
  },
};

export default nextConfig;
