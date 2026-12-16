import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

import tailwindcss from "@tailwindcss/vite";
import path from "path";

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: lazyPlugins(() => [react(), tailwindcss()]),

  // Design-system guardrails — see "Design System" in AGENTS.md.
  lint: {
    ignorePatterns: ["dist/**", "src-tauri/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "lucide-react",
              message: "Use @tabler/icons-react (iconLibrary in components.json).",
            },
            { name: "clsx", message: 'Use `cn` from "cn".' },
            { name: "tailwind-merge", message: 'Use `cn` from "cn".' },
            {
              name: "@/lib/utils",
              message: 'Import `cn` from "cn" directly, like src/components/ui.',
            },
          ],
          patterns: [
            {
              group: ["@radix-ui/*"],
              message: "This project uses Base UI via shadcn (base-nova). Use @/components/ui/*.",
            },
            {
              group: ["@base-ui/react", "@base-ui/react/*"],
              message: "Use the shadcn wrapper in @/components/ui/* instead of Base UI primitives.",
            },
            {
              group: ["../*/components/ui/*", "./components/ui/*", "../components/ui/*"],
              message: "Import UI via the @/components/ui/* alias.",
            },
          ],
        },
      ],
    },
    overrides: [
      {
        // shadcn primitives are the only place allowed to touch Base UI directly.
        files: ["src/components/ui/**"],
        rules: { "no-restricted-imports": "off" },
      },
    ],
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
