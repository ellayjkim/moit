import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 내부 확인용 실제 시트 원문·포스터 원본(.gitignore된 private/)은 배포 산출물에 넣지 않는다(#24).
  // 서버 코드가 요청 때 읽으므로 자동 추적에 잡히는데, 모든 경로에서 명시적으로 뺀다.
  outputFileTracingExcludes: {
    "/**": ["./src/lib/participant/internal-data/private/**/*"],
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
