import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  { ignores: [".next/**", "node_modules/**", "lib/generated/**", "next-env.d.ts", "ml/**", "data/**"] },
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }] } },
  {
    // Ranking is never paid: recommendation code may not import anything commercial.
    files: ["lib/recommend/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["**/payments/**", "**/credits*"], message: "Recommendations must not depend on payments or credits." }] }],
    },
  },
];

export default config;
