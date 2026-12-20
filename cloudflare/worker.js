/**
 * Casi nunca se ejecuta: Cloudflare sirve los archivos y las páginas directo.
 * Solo recibe lo que no existe y no es una navegación del navegador.
 *
 * Un JS/CSS de una versión anterior debe dar 404. Sin esto, el modo SPA respondería
 * index.html y quedaría guardado un año como si fuera ese archivo.
 */
export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/assets/") || pathname.startsWith("/fonts/")) {
      return new Response("No encontrado", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return env.ASSETS.fetch(request); // p. ej. la vista previa de WhatsApp en /producto/:id
  },
};
