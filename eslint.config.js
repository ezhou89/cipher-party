import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/coverage/**",
      "**/.wrangler/**",
      ".superpowers/**",
      "creative/source/**",
      "node_modules/**",
    ],
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Architecture rules enforced here instead of in agent prose.
  {
    files: ["apps/*/src/**/*.{ts,tsx}", "packages/*/src/**/*.ts"],
    ignores: ["**/*.test.{ts,tsx}", "**/test/**"],
    rules: {
      // No runtime logging: seat and host tokens must never reach logs.
      "no-console": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/creative/source/**"],
              message:
                "creative/source is immutable provenance, not a runtime asset.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@cipher-party/game-core",
              allowTypeImports: true,
              message:
                "The server owns rules. The web client renders projections and sends commands only.",
            },
          ],
          patterns: [
            {
              group: ["**/creative/source/**"],
              message:
                "creative/source is immutable provenance, not a runtime asset.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name='canvas']",
          message: "The UI is React DOM, not canvas.",
        },
        {
          selector: "CallExpression[callee.property.name='getContext']",
          message: "The UI is React DOM, not canvas.",
        },
      ],
    },
  },
  {
    files: ["packages/game-core/src/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      // Rules are pure and deterministic: randomness comes from seeds, time from the server caller.
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "Use the seeded generator in random.ts.",
        },
        {
          object: "Date",
          property: "now",
          message: "Pass time in from the authoritative server.",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date']",
          message: "Pass time in from the authoritative server.",
        },
      ],
    },
  },
);
