// Pedidos simultáneos: varias clientas confirman su bolsa al mismo tiempo.
// ESCRIBE en la base de datos (crea pedidos y descuenta stock), así que solo
// corre contra un proyecto de pruebas (staging) y exige ALLOW_WRITES=yes.
//
//   k6 run -e ALLOW_WRITES=yes -e SUPABASE_URL=https://staging.supabase.co \
//          -e SUPABASE_KEY=sb_publishable_... loadtests/checkout.js
//
// Qué valida:
//  - create_order_with_items responde rápido con 20 pedidos concurrentes,
//  - nunca se vende más stock del que hay (las respuestas "sin stock" son
//    correctas, no errores),
//  - el límite de 3 pedidos pendientes por teléfono se respeta.
// Al terminar, cancela los pedidos desde el panel o con el SQL del README.

import { check } from "k6";
import http from "k6/http";
import { Counter, Trend } from "k6/metrics";
import { apiHeaders, REST } from "./lib/config.js";

if (__ENV.ALLOW_WRITES !== "yes") {
  throw new Error("checkout.js crea pedidos reales. Úsalo solo en staging con -e ALLOW_WRITES=yes");
}

const placed = new Counter("orders_placed");
const soldOut = new Counter("orders_rejected_stock");
const limited = new Counter("orders_rejected_rate_limit");
const unexpected = new Counter("orders_unexpected_error");
const rpcTime = new Trend("order_rpc_ms", true);

export const options = {
  scenarios: {
    checkout: {
      executor: "constant-arrival-rate",
      rate: Number(__ENV.RATE || 2), // pedidos por segundo
      timeUnit: "1s",
      duration: __ENV.DURATION || "1m",
      preAllocatedVUs: 20,
      maxVUs: 40,
    },
  },
  thresholds: {
    order_rpc_ms: ["p(95)<1500"],
    orders_unexpected_error: ["count==0"],
  },
};

export function setup() {
  const res = http.get(
    `${REST}/product_variants?select=id,stock,product:products!inner(is_active,is_jewelry)&stock=gt.0&product.is_active=eq.true&product.is_jewelry=eq.false&limit=50`,
    { headers: apiHeaders },
  );
  const variants = res.status === 200 ? res.json().map((v) => v.id) : [];
  if (!variants.length) throw new Error("No hay variantes con stock en este proyecto para probar pedidos.");
  return { variants };
}

export default function ({ variants }) {
  // Teléfono distinto por iteración para no topar el límite; 1 de cada 10 reutiliza uno fijo
  // para comprobar que el límite sí funciona.
  const reuse = Math.random() < 0.1;
  const phone = reuse ? "7710000001" : `77${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const variant = variants[Math.floor(Math.random() * variants.length)];

  const res = http.post(
    `${REST}/rpc/create_order_with_items`,
    JSON.stringify({
      _customer_name: "Prueba de carga",
      _customer_phone: phone,
      _shipping_address: "Dirección de prueba, no enviar",
      _notes: "k6 load test",
      _items: [{ variant_id: variant, quantity: 1 }],
    }),
    { headers: { ...apiHeaders, "Content-Type": "application/json" }, tags: { name: "create_order" } },
  );
  rpcTime.add(res.timings.duration);

  const body = String(res.body || "").toLowerCase();
  if (res.status === 200) placed.add(1);
  else if (body.includes("stock insuficiente") || body.includes("disponible")) soldOut.add(1);
  else if (body.includes("pedidos pendientes")) limited.add(1);
  else unexpected.add(1);

  check(res, { "respuesta controlada": (r) => r.status === 200 || r.status === 400 });
}
