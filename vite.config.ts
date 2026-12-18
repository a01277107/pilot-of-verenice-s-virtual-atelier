import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * Completa index.html con valores del entorno:
 *   %SITE_URL%         VITE_SITE_URL (dominio público, para la imagen de vista previa)
 *   %SUPABASE_ORIGIN%  origen de VITE_SUPABASE_URL (preconnect)
 */
function htmlEnv(env: Record<string, string>): Plugin {
  const siteUrl = (env.VITE_SITE_URL ?? "").replace(/\/$/, "");
  let supabaseOrigin = "";
  try {
    supabaseOrigin = new URL(env.VITE_SUPABASE_URL).origin;
  } catch {
    /* sin variable: se omite el preconnect */
  }
  return {
    name: "html-env",
    transformIndexHtml: (html) =>
      html
        .replaceAll("%SITE_URL%", siteUrl)
        .replace(
          /\s*<link rel="preconnect" href="%SUPABASE_ORIGIN%" crossorigin \/>/,
          supabaseOrigin ? `\n    <link rel="preconnect" href="${supabaseOrigin}" crossorigin />` : "",
        ),
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env } as Record<string, string>;
  return {
    server: {
      host: "localhost",
      port: 8080,
    },
    plugins: [react(), tailwindcss(), htmlEnv(env)],
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "./src") },
    },
    build: {
      target: "es2022",
      // Evita incrustar imágenes en el JS: así se cachean por separado.
      assetsInlineLimit: 1024,
    },
  };
});
