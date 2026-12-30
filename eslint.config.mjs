import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const features = ["next-bake", "week", "inventory", "recipes", "day-close", "charts", "spreadsheets"];
const rawHtml = ["dangerouslySetInnerHTML", "innerHTML", "outerHTML", "insertAdjacentHTML", "setHTMLUnsafe", "srcDoc"];
const demoApiConsumers = ["src/api/client.ts", "src/app/[[]lang[]]/error.tsx", "src/components/shell/restore-demo.tsx"];

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "no-restricted-syntax": [
        "error",
        { selector: `[name=/^(${rawHtml.join("|")})$/]`, message: "Render text with React, never raw HTML." },
      ],
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/domain",
              from: ["./src/app", "./src/api", "./src/components", "./src/features", "./src/files", "./src/i18n"],
              message: "Business rules depend on nothing else.",
            },
            {
              target: "./src/files",
              from: ["./src/app", "./src/api", "./src/components", "./src/features", "./src/i18n"],
              message: "Reading and writing files knows only cells.",
            },
            {
              target: ["./src/api", "./src/components", "./src/i18n"],
              from: ["./src/app", "./src/features"],
              message: "Shared code never depends on a screen.",
            },
            { target: "./src/features", from: "./src/app" },
            ...features.map((feature) => ({
              target: `./src/features/${feature}`,
              from: "./src/features",
              except: [`./${feature}`],
              message: "Screens do not depend on each other.",
            })),
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/api/demo/**", ...demoApiConsumers],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/api/demo/*", "**/demo/*"], message: "Use the api through @/api/client." }] },
      ],
    },
  },
  globalIgnores([".next/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
