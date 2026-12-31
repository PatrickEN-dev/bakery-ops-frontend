import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const features = [
  "home",
  "orders",
  "leftovers",
  "special-orders",
  "production",
  "oven",
  "next-nights",
  "delivery-notes",
  "past-nights",
  "inventory",
  "results",
  "products",
  "spreadsheets",
];
const rawHtml = [
  "dangerouslySetInnerHTML",
  "innerHTML",
  "outerHTML",
  "insertAdjacentHTML",
  "createContextualFragment",
  "setHTMLUnsafe",
  "srcDoc",
  "srcdoc",
].join("|");
const noRawHtml = "Render text with React, never raw HTML.";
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
        { selector: `[name=/^(${rawHtml})$/], Literal[value=/^(${rawHtml})$/]`, message: noRawHtml },
        { selector: "MemberExpression[object.name='document'][property.name=/^write/]", message: noRawHtml },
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
            { target: "./src/api", from: "./src/components", message: "Data does not know how it is shown." },
            {
              target: "./src/i18n",
              from: ["./src/components", "./src/api", "./src/files"],
              except: ["./api-error.ts", "./file-error.ts"],
              message: "Texts depend only on the rules and on the error codes.",
            },
            { target: "./src/components", from: "./src/files", message: "Only the spreadsheets screen reads files." },
            { target: "./src/features", from: "./src/app" },
            { target: "./src/features", from: "./src/api/demo", message: "Use the api through @/api/client." },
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
  {
    files: ["src/{domain,files}/**/*.{ts,tsx}"],
    ignores: ["**/*.test.ts", "src/files/test-workbook.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [{ regex: "^(?!\\.|@/)", message: "Plain TypeScript only, without packages." }],
        },
      ],
    },
  },
  globalIgnores([".next/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
