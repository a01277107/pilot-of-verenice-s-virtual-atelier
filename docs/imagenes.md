# Imágenes de producto

## Cómo funciona hoy

1. En el panel, Verenice elige una foto (puede venir directo del celular: 2–8 MB, HEIC/JPEG/PNG).
2. **El navegador la comprime antes de subirla** (`src/lib/images/compress.ts`):
   - corrige la orientación EXIF,
   - genera **dos archivos**: `full` (lado mayor 1600 px, objetivo ≤ 180 KB) y `thumb` (640 px, ≤ 45 KB),
   - usa **WebP**; en navegadores que no lo codifican (Safari viejo) cae a JPEG con fondo hueso,
   - baja la calidad en pasos de 0.82 → 0.5 y, si aún no cabe, reduce dimensiones.
3. Se suben a Supabase Storage, bucket `products`, en `{uuid}/full.webp` y `{uuid}/thumb.webp`, con `Cache-Control: max-age=31536000` (las rutas nunca se reutilizan).
4. En la base se guarda solo la URL de `full`; la miniatura se deduce (`thumbUrlFor`). Las tarjetas usan `thumb`, la ficha usa `full`.
5. Al guardar un producto se borran las fotos que dejaron de usarse; al cancelar, las que se subieron en esa edición.

El bucket rechaza en el servidor cualquier archivo > 1 MB o que no sea WebP/JPEG (migración `20261217130000_catalog_performance.sql`), así que nadie puede subir originales pesados aunque se salte el panel.

**Medido** en Chrome con una foto real de celular: 1.9 MB (3024×3780) → `full` 165 KB (1280×1600) + `thumb` 45 KB, en ~1 s.

## ¿Cuándo conviene mudarse a Cloudflare R2?

| | Supabase Storage (plan Free) | Cloudflare R2 |
| --- | --- | --- |
| Almacenamiento incluido | 1 GB | 10 GB/mes gratis |
| Transferencia (egress) | cuota mensual limitada | **gratis, sin límite** |
| Complejidad | ya está integrado | requiere una función que firme las subidas |

Cifras de referencia (revisa precios vigentes en supabase.com/pricing y cloudflare.com/r2):

- Cada producto con 2 fotos ocupa ~0.45 MB → 1 GB alcanza para **~2,000 productos**.
- Una visita típica (inicio + colección + 2 fichas) descarga ~1.5 MB de fotos de producto.

**Recomendación:** quedarse en Supabase mientras el panel de Supabase (Settings → Usage) muestre el egress de Storage por debajo del 70 % de la cuota. Migrar a R2 cuando:

- el egress se acerque al límite (más de ~2,500 visitas al mes con navegación completa), o
- el almacenamiento pase de ~700 MB, o
- se quiera un dominio propio para imágenes (`img.tudominio.com`).

## Cómo migrar a R2 (cuando toque)

La app ya está preparada: todo pasa por la interfaz `ImageStore` en `src/lib/images/storage.ts`. Solo hay que escribir otra implementación y cambiar una línea.

### 1. En Cloudflare (a mano)

1. **R2 → Create bucket** `vboutique-products`.
2. **Settings → Custom Domains → Connect** `img.tudominio.com` (el dominio debe estar en Cloudflare). Esto lo hace público y lo pone detrás de la CDN.
3. **Settings → CORS policy**:
   ```json
   [{ "AllowedOrigins": ["https://tudominio.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type", "cache-control"], "MaxAgeSeconds": 3600 }]
   ```
4. **R2 → Manage API tokens → Create** con permiso *Object Read & Write* solo para ese bucket. Guarda `Access Key ID`, `Secret Access Key` y el `Account ID`.

### 2. Función que firma subidas (Supabase Edge Function)

R2 no acepta subidas anónimas, y las claves **nunca** deben ir en el navegador. Una Edge Function verifica que quien pide sea admin y devuelve URLs firmadas de corta duración.

```bash
supabase secrets set R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET=vboutique-products
supabase functions new r2-sign
```

`supabase/functions/r2-sign/index.ts`:

```ts
import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1";

const r2 = new AwsClient({
  accessKeyId: Deno.env.get("R2_ACCESS_KEY_ID")!,
  secretAccessKey: Deno.env.get("R2_SECRET_ACCESS_KEY")!,
  service: "s3",
  region: "auto",
});
const endpoint = `https://${Deno.env.get("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${Deno.env.get("R2_BUCKET")}`;
const PATH = /^[0-9a-f-]{36}\/(full|thumb)\.(webp|jpg)$/;
const cors = { "Access-Control-Allow-Origin": "https://tudominio.com", "Access-Control-Allow-Headers": "authorization, content-type, apikey" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: user } = await supabase.auth.getUser();
  const { data: isAdmin } = user.user
    ? await supabase.rpc("has_role", { _user_id: user.user.id, _role: "admin" })
    : { data: false };
  if (!isAdmin) return new Response("No autorizado", { status: 403, headers: cors });

  const { action, paths } = (await req.json()) as { action: "put" | "delete"; paths: string[] };
  if (!Array.isArray(paths) || paths.length > 10 || !paths.every((p) => PATH.test(p))) {
    return new Response("Rutas inválidas", { status: 400, headers: cors });
  }
  if (action === "delete") {
    await Promise.all(paths.map((p) => r2.fetch(`${endpoint}/${p}`, { method: "DELETE" })));
    return Response.json({ ok: true }, { headers: cors });
  }
  const urls = await Promise.all(
    paths.map(async (p) => {
      const signed = await r2.sign(`${endpoint}/${p}?X-Amz-Expires=300`, { method: "PUT", aws: { signQuery: true } });
      return signed.url;
    }),
  );
  return Response.json({ urls }, { headers: cors });
});
```

```bash
supabase functions deploy r2-sign
```

### 3. En el código (un archivo)

En `src/lib/images/storage.ts`, agrega la implementación y cámbiala:

```ts
const R2_PUBLIC = import.meta.env.VITE_IMAGES_BASE_URL; // https://img.tudominio.com/

const r2Store: ImageStore = {
  publicBaseUrl: R2_PUBLIC,
  async upload(path, blob, contentType) {
    const { data, error } = await supabase.functions.invoke("r2-sign", { body: { action: "put", paths: [path] } });
    if (error) throw new Error("No se pudo autorizar la subida");
    const res = await fetch(data.urls[0], {
      method: "PUT",
      body: blob,
      headers: { "content-type": contentType, "cache-control": "public, max-age=31536000, immutable" },
    });
    if (!res.ok) throw new Error(`No se pudo subir la imagen (${res.status})`);
  },
  async remove(paths) {
    if (paths.length === 0) return;
    const { error } = await supabase.functions.invoke("r2-sign", { body: { action: "delete", paths } });
    if (error) throw new Error("No se pudieron borrar imágenes");
  },
};

export const imageStore: ImageStore = r2Store;
```

Y en `vercel.json` (de ahí se genera también la CSP de Cloudflare), agrega:

- `img-src … https://img.tudominio.com`
- `connect-src … https://*.r2.cloudflarestorage.com`

### 4. Mover las fotos existentes

1. Copia todo el bucket con [rclone](https://rclone.org) (Supabase Storage expone API S3 en *Project Settings → Storage → S3 Connection*):
   ```bash
   rclone copy supabase:products r2:vboutique-products --progress
   ```
2. Cambia las URLs guardadas (SQL Editor, después de verificar que las imágenes abren en el dominio nuevo):
   ```sql
   update public.products set
     flat_image_url = replace(flat_image_url, 'https://TU-PROYECTO.supabase.co/storage/v1/object/public/products/', 'https://img.tudominio.com/'),
     ai_image_url   = replace(ai_image_url,   'https://TU-PROYECTO.supabase.co/storage/v1/object/public/products/', 'https://img.tudominio.com/');
   ```
3. Despliega el front con `VITE_IMAGES_BASE_URL` configurada.
4. Deja el bucket de Supabase unas semanas como respaldo y luego vacíalo.

Las fotos antiguas que no siguen el formato `{uuid}/full.ext` (subidas antes de la compresión) siguen funcionando: `thumbUrlFor` devuelve la misma URL cuando no puede deducir una miniatura.
