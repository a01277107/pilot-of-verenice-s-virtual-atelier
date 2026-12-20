// Recorrido de compradora desde un enlace de WhatsApp: entra a la tienda, mira
// novedades y una colección, abre productos y revisa su bolsa.
// Solo lectura: se puede correr contra producción con aviso previo.
//
//   k6 run -e BASE_URL=https://tu-dominio -e SUPABASE_URL=https://xxx.supabase.co \
//          -e SUPABASE_KEY=sb_publishable_... loadtests/browse.js
//
// Por defecto: sube a 50 usuarias simultáneas, se mantiene 3 minutos y baja.

import { check, group, sleep } from "k6";
import http from "k6/http";
import { Trend } from "k6/metrics";
import { apiHeaders, BASE_URL, PAGE_SIZE, REST, SUMMARY_COLUMNS, think } from "./lib/config.js";

const VUS = Number(__ENV.VUS || 50);
const HOLD = __ENV.HOLD || "3m";

const catalogTime = new Trend("catalog_ms", true);
const productTime = new Trend("product_ms", true);

export const options = {
  scenarios: {
    shoppers: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: VUS },
        { duration: HOLD, target: VUS },
        { duration: "20s", target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{kind:page}": ["p(95)<800"],
    "http_req_duration{kind:api}": ["p(95)<800"],
    catalog_ms: ["p(95)<800"],
    product_ms: ["p(95)<600"],
    checks: ["rate>0.99"],
  },
};

const page = (path) => http.get(`${BASE_URL}${path}`, { tags: { kind: "page", name: `page ${path.split("?")[0]}` } });

const api = (path, name, extra = {}) =>
  http.get(`${REST}${path}`, { headers: { ...apiHeaders, ...extra }, tags: { kind: "api", name } });

function catalog(filter, name) {
  const res = api(
    `/products?select=${SUMMARY_COLUMNS}&is_active=eq.true&${filter}&order=created_at.desc,id.desc&offset=0&limit=${PAGE_SIZE}`,
    name,
  );
  catalogTime.add(res.timings.duration);
  check(res, { [`${name} 200`]: (r) => r.status === 200 });
  return res.status === 200 ? res.json() : [];
}

/** Descarga index.html y los JS/CSS que enlaza (lo que hace un navegador sin caché). */
function loadShell(path) {
  const res = page(path);
  check(res, { "html 200": (r) => r.status === 200 });
  const assets = [...String(res.body).matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  if (assets.length) {
    http.batch(assets.map((a) => ["GET", `${BASE_URL}${a}`, null, { tags: { kind: "asset", name: "asset" } }]));
  }
}

export default function () {
  // 1 de cada 3 visitas llega sin caché (primera vez); las demás ya tienen JS/CSS.
  const firstVisit = Math.random() < 0.33;

  group("inicio", () => {
    if (firstVisit) loadShell("/");
    else page("/");
    api("/site_settings?select=key,value", "settings");
    catalog("is_jewelry=eq.false", "novedades");
  });
  sleep(think(2, 6));

  let products = [];
  group("coleccion", () => {
    const season = Math.random() < 0.5 ? "primavera_verano" : "otono_invierno";
    page(season === "primavera_verano" ? "/primavera-verano" : "/otono-invierno");
    products = catalog(`is_jewelry=eq.false&season=eq.${season}`, "coleccion");
  });
  sleep(think(3, 8));

  // Abre 1 a 3 productos.
  const views = 1 + Math.floor(Math.random() * 3);
  const variantIds = [];
  for (let i = 0; i < views && products.length; i++) {
    const p = products[Math.floor(Math.random() * products.length)];
    group("producto", () => {
      page(`/producto/${p.id}`);
      const res = api(
        `/products?select=*,product_variants(id,product_id,size,color,stock)&id=eq.${p.id}`,
        "producto",
        { Accept: "application/vnd.pgrst.object+json" },
      );
      productTime.add(res.timings.duration);
      check(res, { "producto 200": (r) => r.status === 200 });
      const variant = res.status === 200 ? (res.json().product_variants || [])[0] : null;
      if (variant) variantIds.push(variant.id);
    });
    sleep(think(4, 10));
  }

  // Revisa la bolsa: precios y stock vigentes de lo que agregó.
  if (variantIds.length && Math.random() < 0.5) {
    group("bolsa", () => {
      page("/carrito");
      const res = api(
        `/product_variants?select=id,stock,product:products(price,is_active,is_jewelry)&id=in.(${variantIds.join(",")})`,
        "bolsa",
      );
      check(res, { "bolsa 200": (r) => r.status === 200 });
    });
    sleep(think(3, 6));
  }

  // Algunas pasan a joyería.
  if (Math.random() < 0.25) {
    group("joyeria", () => {
      page("/joyeria");
      catalog("is_jewelry=eq.true", "joyeria");
    });
    sleep(think(2, 5));
  }
}
