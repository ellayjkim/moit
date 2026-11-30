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
    // 지금은 테스트 파일이 없어 '러너 실행 확인'만 통과시킨다.
    // F1 테스트(src/lib/shared/**/*.test.ts)를 추가하는 PR에서 이 줄을 지워 테스트 누락도 실패로 만든다.
    passWithNoTests: true,
  },
});
