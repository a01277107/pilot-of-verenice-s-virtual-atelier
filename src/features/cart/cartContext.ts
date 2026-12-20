import { createContext, useContext, type Dispatch } from "react";
import type { CartAction, CartItem } from "./cartStore";

interface CartContextValue {
  items: CartItem[];
  count: number;
  dispatch: Dispatch<CartAction>;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return ctx;
}
