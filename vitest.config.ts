import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Las pruebas cubren lógica pura y la base de datos (PGlite); no necesitan DOM.
    environment: "node",
    include: ["src/**/*.test.ts", "supabase/tests/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
});
