import parser from "@typescript-eslint/parser";
import plugin from "@typescript-eslint/eslint-plugin";

export default [
  { ignores: ["dist/**", "coverage/**"] },
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser, ecmaVersion: 2024, sourceType: "module" },
    plugins: { "@typescript-eslint": plugin },
    rules: {
      ...plugin.configs.recommended.rules,
      eqeqeq: "error",
      "no-debugger": "error",
    },
  },
  {
    files: [
      "tests/**/*.mjs",
      "src/**/*.mjs",
      "bin/**/*.mjs",
      "scripts/**/*.mjs",
      "examples/**/*.mjs",
    ],
    languageOptions: { ecmaVersion: 2024, sourceType: "module" },
    rules: {
      eqeqeq: "error",
      "no-debugger": "error",
      "no-undef": "error",
      "no-unused-vars": "error",
    },
  },
];
