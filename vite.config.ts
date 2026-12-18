import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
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

/** Cabeceras de seguridad de vercel.json, para que `vite preview` se comporte como producción. */
function productionHeaders(): Record<string, string> {
  const config = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "vercel.json"), "utf8")) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const all = config.headers.find((h) => h.source === "/(.*)")?.headers ?? [];
  return Object.fromEntries(all.filter((h) => h.key !== "Strict-Transport-Security")
      .map((h) => [h.key, h.value.replace("; upgrade-insecure-requests", "")]));
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env } as Record<string, string>;
  return {
    server: {
      host: "localhost",
      port: 8080,
    },
    preview: {
      headers: productionHeaders(),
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
