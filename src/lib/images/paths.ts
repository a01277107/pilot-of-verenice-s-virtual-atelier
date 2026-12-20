/**
 * Convención de rutas para las imágenes de producto:
 *
 *   <uuid>/full.webp   foto grande (página de producto)
 *   <uuid>/thumb.webp  miniatura (tarjetas, carrito, panel)
 *
 * En la base de datos solo se guarda la URL de `full`; la miniatura se deriva.
 * Las imágenes antiguas (un solo archivo) siguen funcionando: su miniatura es
 * la misma URL.
 */

const FULL_RE = /\/full\.(webp|jpg)(\?.*)?$/;

export function imagePaths(id: string, ext: "webp" | "jpg") {
  return { full: `${id}/full.${ext}`, thumb: `${id}/thumb.${ext}` };
}

export function thumbUrlFor(url: string | null | undefined): string | null {
  if (!url) return null;
  return FULL_RE.test(url) ? url.replace(FULL_RE, "/thumb.$1$2") : url;
}

/** Ruta dentro del bucket a partir de una URL pública, o null si no es nuestra. */
export function storagePathFromPublicUrl(url: string, publicBaseUrl: string): string | null {
  const base = publicBaseUrl.endsWith("/") ? publicBaseUrl : `${publicBaseUrl}/`;
  if (!url.startsWith(base)) return null;
  const path = decodeURIComponent(url.slice(base.length).split("?")[0]);
  return path && !path.includes("..") ? path : null;
}

/** Todas las rutas (full + thumb) que ocupa una imagen guardada. */
export function storagePathsForImage(url: string, publicBaseUrl: string): string[] {
  const full = storagePathFromPublicUrl(url, publicBaseUrl);
  if (!full) return [];
  const thumb = thumbUrlFor(url);
  const thumbPath = thumb && thumb !== url ? storagePathFromPublicUrl(thumb, publicBaseUrl) : null;
  return thumbPath ? [full, thumbPath] : [full];
}
