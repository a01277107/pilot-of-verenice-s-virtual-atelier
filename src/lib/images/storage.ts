import { supabase } from "@/lib/supabase/client";
import { compressImageFile, type CompressedImage } from "./compress";
import { imagePaths, storagePathsForImage } from "./paths";

/**
 * Dónde viven las imágenes de producto.
 *
 * Toda la app sube y borra imágenes a través de esta interfaz. Hoy se usa
 * Supabase Storage; para mudarse a Cloudflare R2 (u otro) basta con escribir
 * otra implementación de `ImageStore` y cambiar `imageStore` abajo.
 * Ver docs/imagenes.md.
 */
export interface ImageStore {
  /** URL pública base; las URLs guardadas empiezan con ella. */
  publicBaseUrl: string;
  upload(path: string, blob: Blob, contentType: string): Promise<void>;
  remove(paths: string[]): Promise<void>;
}

const BUCKET = "products";

const supabaseStore: ImageStore = {
  publicBaseUrl: supabase.storage.from(BUCKET).getPublicUrl("").data.publicUrl,
  async upload(path, blob, contentType) {
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
      contentType,
      // Las rutas son únicas (uuid), así que el navegador y la CDN pueden
      // guardarlas un año sin riesgo de servir una versión vieja.
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) throw new Error(`No se pudo subir la imagen: ${error.message}`);
  },
  async remove(paths) {
    if (paths.length === 0) return;
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) throw new Error(`No se pudieron borrar imágenes: ${error.message}`);
  },
};

export const imageStore: ImageStore = supabaseStore;

/** Tamaños que se generan por cada foto subida. */
export const PRODUCT_IMAGE_PRESETS = {
  full: { maxDimension: 1600, targetBytes: 180 * 1024 },
  thumb: { maxDimension: 640, targetBytes: 45 * 1024 },
} as const;

export interface UploadedImage {
  url: string;
  originalBytes: number;
  full: CompressedImage;
  thumb: CompressedImage;
}

export async function uploadProductImage(file: File, store: ImageStore = imageStore): Promise<UploadedImage> {
  const { full, thumb } = await compressImageFile(file, PRODUCT_IMAGE_PRESETS);
  const ext = full.type === "image/webp" ? "webp" : "jpg";
  const paths = imagePaths(crypto.randomUUID(), ext);

  await store.upload(paths.thumb, thumb.blob, thumb.type);
  try {
    await store.upload(paths.full, full.blob, full.type);
  } catch (err) {
    await store.remove([paths.thumb]).catch(() => {});
    throw err;
  }
  const base = store.publicBaseUrl.endsWith("/") ? store.publicBaseUrl : `${store.publicBaseUrl}/`;
  return { url: `${base}${paths.full}`, originalBytes: file.size, full, thumb };
}

/** Borra del almacenamiento las imágenes (y sus miniaturas). Ignora URLs ajenas. */
export async function deleteProductImages(urls: (string | null | undefined)[], store: ImageStore = imageStore) {
  const paths = urls.filter((u): u is string => Boolean(u)).flatMap((u) => storagePathsForImage(u, store.publicBaseUrl));
  await store.remove([...new Set(paths)]);
}
