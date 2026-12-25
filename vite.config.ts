import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

import tailwindcss from "@tailwindcss/vite";
import path from "path";
import skillsLock from "./skills-lock.json" with { type: "json" };

/**
 * Skills from other people, listed by `skills add` in skills-lock.json. Their files stay as
 * upstream wrote them, so they are not linted or formatted. Our own skills still are.
 */
const installedSkills = Object.keys(skillsLock.skills).flatMap((name) => [
  `.claude/skills/${name}/**`,
  `.agents/skills/${name}/**`,
]);

/** Imports that bypass the design system or the app's wrappers. */
function restrictedImports({ allowTauri = false } = {}) {
  return {
    paths: [
      {
        name: "lucide-react",
        message: "Use @tabler/icons-react (iconLibrary in components.json).",
      },
      { name: "react-icons", message: "Use @tabler/icons-react." },
      { name: "clsx", message: 'Use `cn` from "cn".' },
      { name: "tailwind-merge", message: 'Use `cn` from "cn".' },
      { name: "@/lib/utils", message: 'Import `cn` from "cn" directly, like src/components/ui.' },
      { name: "moment", message: "Use date-fns." },
      { name: "dayjs", message: "Use date-fns." },
      { name: "luxon", message: "Use date-fns." },
    ],
    patterns: [
      {
        group: ["@radix-ui/**"],
        message: "This project uses Base UI via shadcn (base-nova). Use @/components/ui/*.",
      },
      {
        group: ["@base-ui/react", "@base-ui/react/**"],
        message: "Use the shadcn wrapper in @/components/ui/* instead of Base UI primitives.",
      },
      {
        group: ["../*/components/ui/*", "./components/ui/*", "../components/ui/*"],
        message: "Import UI via the @/components/ui/* alias.",
      },
      { group: ["../../*"], message: "Use the @/ alias instead of deep relative imports." },
      ...(allowTauri
        ? []
        : [
            {
              group: ["@tauri-apps/**"],
              message:
                "Talk to Tauri through a wrapper (use-app-window.ts, src/hooks, src/lib) so the app still runs in the browser.",
            },
          ]),
    ],
  };
}

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: lazyPlugins(() => [react(), tailwindcss()]),

  fmt: { ignorePatterns: [...installedSkills] },

  // Guardrails — see "Design System" in AGENTS.md. Run with `vp check`.
  lint: {
    ignorePatterns: ["dist/**", "src-tauri/**", ...installedSkills],
    jsPlugins: ["./lint/design-system.js"],
    plugins: ["typescript", "unicorn", "oxc", "react", "jsx-a11y", "import"],
    categories: { correctness: "error" },
    options: { typeAware: true, typeCheck: true },
    rules: {
      // Design system (lint/design-system.js)
      "design/icon-button-label": "error",
      "design/no-arbitrary-values": "error",
      "design/no-cursor-classes": "error",
      "design/no-dark-variant": "error",
      "design/no-heavy-elevation": "error",
      "design/no-manual-number-format": "error",
      "design/no-native-scroll": "error",
      "design/no-raw-colors": "error",
      "design/no-raw-elements": "error",
      "no-restricted-imports": ["error", restrictedImports()],

      // React
      "react/react-in-jsx-scope": "off",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "error",
      "react/jsx-key": "error",
      "react/no-array-index-key": "error",
      "react/no-unstable-nested-components": "error",
      "react/no-danger": "error",
      "react/jsx-no-target-blank": "error",

      // Accessibility
      "jsx-a11y/alt-text": "error",
      "jsx-a11y/anchor-is-valid": "error",
      "jsx-a11y/click-events-have-key-events": "error",
      "jsx-a11y/no-static-element-interactions": "error",
      "jsx-a11y/no-noninteractive-element-interactions": "error",
      "jsx-a11y/no-noninteractive-tabindex": "error",

      // TypeScript (type-aware)
      "typescript/no-explicit-any": "error",
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/switch-exhaustiveness-check": "error",

      // General
      "no-console": ["error", { allow: ["warn", "error"] }],
      "no-alert": "error",
      eqeqeq: ["error", "smart"],
      "no-var": "error",
      "prefer-const": "error",
      "unicorn/filename-case": ["error", { case: "kebabCase" }],
      "import/no-default-export": "error",
      "import/no-cycle": "error",
      "import/no-duplicates": "error",
    },
    overrides: [
      {
        // Vendored shadcn primitives: keep upstream code as-is. They're the only place that may
        // touch Base UI, raw elements and dark: variants. Correctness and type checks still run.
        files: ["src/components/ui/**"],
        rules: {
          "no-restricted-imports": "off",
          "design/icon-button-label": "off",
          "design/no-arbitrary-values": "off",
          "design/no-cursor-classes": "off",
          "design/no-dark-variant": "off",
          "design/no-heavy-elevation": "off",
          "design/no-manual-number-format": "off",
          "design/no-native-scroll": "off",
          "design/no-raw-colors": "off",
          "design/no-raw-elements": "off",
          "react/no-array-index-key": "off",
          "react/no-danger": "off",
          "react/no-unstable-nested-components": "off",
          "react/set-state-in-effect": "off",
          "jsx-a11y/click-events-have-key-events": "off",
          "jsx-a11y/label-has-associated-control": "off",
          "jsx-a11y/no-noninteractive-element-interactions": "off",
          "jsx-a11y/no-noninteractive-tabindex": "off",
          "jsx-a11y/prefer-tag-over-role": "off",
          "typescript/restrict-template-expressions": "off",
          eqeqeq: "off",
        },
      },
      {
        // The only files that talk to Tauri directly. Everything else goes through them.
        files: ["src/components/title-bar/use-app-window.ts", "src/hooks/**", "src/lib/**"],
        rules: { "no-restricted-imports": ["error", restrictedImports({ allowTauri: true })] },
      },
      {
        // The one place that creates number formatters.
        files: ["src/lib/format.ts"],
        rules: { "design/no-manual-number-format": "off" },
      },
      {
        // Tooling entry points must default-export.
        files: ["vite.config.ts", "lint/**"],
        rules: { "import/no-default-export": "off" },
      },
    ],
  },

  // Pre-commit (.vite-hooks/pre-commit): format, fix and check the staged files.
  staged: {
    "*.{js,jsx,ts,tsx,json,css,md,html,yml,yaml}": "vp check --fix",
  },

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
