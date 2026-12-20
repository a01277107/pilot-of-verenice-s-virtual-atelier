import { useEffect, useMemo, useReducer, type ReactNode } from "react";
import { CartContext } from "./cartContext";
import { STORAGE_KEY, cartCount, cartReducer, loadCart, sanitizeCart } from "./cartStore";

export function CartProvider({ children }: { children: ReactNode }) {
  // Inicialización perezosa: el carrito guardado está listo desde el primer render.
  const [items, dispatch] = useReducer(cartReducer, undefined, () => loadCart(localStorage));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* almacenamiento lleno o bloqueado (modo privado) */
    }
  }, [items]);

  // Mantiene sincronizadas varias pestañas abiertas.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      try {
        dispatch({ type: "replace", items: sanitizeCart(JSON.parse(e.newValue ?? "[]")) });
      } catch {
        /* ignorar */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo(() => ({ items, count: cartCount(items), dispatch }), [items]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
