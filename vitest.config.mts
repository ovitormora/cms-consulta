import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Liga o servidor de produção antes dos testes e desliga no fim.
    globalSetup: ["tests/servidor.ts"],
  },
});
