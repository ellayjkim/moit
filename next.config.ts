import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 내부 확인용 포스터(비공개 폴더)를 포스터 API 배포 파일에 포함한다. public/에 두지 않는다.
  outputFileTracingIncludes: {
    "/api/participant/internal-posters/\\[file\\]": ["./src/lib/participant/internal-data/posters/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
