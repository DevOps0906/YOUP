import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['@youp/ui', '@youp/core', '@youp/supabase'],
};

export default config;
