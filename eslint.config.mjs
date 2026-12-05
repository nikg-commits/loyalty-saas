import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "node_modules/**", ".data/**", "playwright-report/**", "test-results/**", "next-env.d.ts", "public/vendor/**"] },
  {
    rules: {
      // Security rule from SECURITY.md: no raw HTML injection.
      "react/no-danger": "error",
    },
  },
];
export default config;
