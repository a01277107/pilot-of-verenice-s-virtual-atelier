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

/** Cabeceras de seguridad de todas las páginas. vercel.json es la única fuente. */
function securityHeaders(): { key: string; value: string }[] {
  const config = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "vercel.json"), "utf8")) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const all = config.headers.find((h) => h.source === "/(.*)")?.headers;
  if (!all?.length) throw new Error("vercel.json no tiene las cabeceras de seguridad de /(.*)");
  return all;
}

/** Las mismas en `vite preview`, sin lo que solo aplica con HTTPS. */
function previewHeaders(): Record<string, string> {
  return Object.fromEntries(securityHeaders().filter((h) => h.key !== "Strict-Transport-Security")
      .map((h) => [h.key, h.value.replace("; upgrade-insecure-requests", "")]));
}

/**
 * Genera dist/_headers para Cloudflare. Las páginas ya salen con max-age=0 por defecto;
 * si dos reglas pusieran Cache-Control, Cloudflare juntaría los valores.
 */
function cloudflareHeaders(): Plugin {
  const year = "public, max-age=31536000, immutable";
  const day = "public, max-age=86400, stale-while-revalidate=604800";
  const cache: Record<string, string> = { "/assets/*": year, "/fonts/*": year };
  for (const f of ["favicon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "og-image.jpg", "manifest.webmanifest"]) {
    cache[`/${f}`] = day;
  }
  return {
    name: "cloudflare-headers",
    apply: "build",
    generateBundle() {
      const rules = [
        ["/*", ...securityHeaders().map((h) => `  ${h.key}: ${h.value}`)],
        ...Object.entries(cache).map(([route, value]) => [route, `  Cache-Control: ${value}`]),
      ];
      this.emitFile({ type: "asset", fileName: "_headers", source: rules.map((r) => r.join("\n")).join("\n\n") + "\n" });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env } as Record<string, string>;
  return {
    server: {
      host: "localhost",
      port: 8080,
    },
    preview: {
      headers: previewHeaders(),
    },
    plugins: [react(), tailwindcss(), htmlEnv(env), cloudflareHeaders()],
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
