import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// 순수 로직(F1 판정 등) 단위 테스트용. 컴포넌트 테스트가 필요해지면 jsdom 등은 별도 협의 후 추가한다.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    passWithNoTests: true,
  },
});
