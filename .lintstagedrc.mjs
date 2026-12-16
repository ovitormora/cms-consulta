import { defineConfig } from "lint-staged/config";

// Roda no pre-commit (.husky/pre-commit), só nos arquivos que estão no commit.
// As correções automáticas entram no commit; se sobrar erro ou aviso, o commit
// é bloqueado.
export default defineConfig({
  // ESLint primeiro (corrige o que puder), depois o Prettier formata.
  // --no-warn-ignored: não avisa sobre arquivos ignorados no eslint.config.mjs.
  "*.{js,jsx,mjs,cjs,ts,tsx}": [
    "eslint --fix --max-warnings=0 --no-warn-ignored",
    "prettier --write",
  ],
  // Demais formatos que o Prettier entende. Respeita o .prettierignore.
  "*.{json,md,css,yml,yaml,html}": "prettier --write",
});
