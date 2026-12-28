const nextConfig = {
  transpilePackages: [
    "@cinema/ui",
    "@cinema/validation",
    "@cinema/shared-types",
  ],
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        hostname: "**",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
