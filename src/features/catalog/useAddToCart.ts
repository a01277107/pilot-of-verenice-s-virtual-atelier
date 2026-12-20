import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useCart } from "@/features/cart/cartContext";
import { thumbUrlFor } from "@/lib/images/paths";
import type { ProductWithVariants } from "./api";
import type { VariantPicker } from "./useVariantPicker";

/** Agrega la variante elegida a la bolsa y avisa con un toast. Devuelve false si falta elegir algo. */
export function useAddToCart() {
  const { dispatch } = useCart();
  const navigate = useNavigate();

  return (product: ProductWithVariants, picker: VariantPicker) => {
    const variant = picker.selected;
    if (!variant) {
      toast.error(picker.size ? "Elige un color" : "Elige tu talla");
      return false;
    }
    dispatch({
      type: "add",
      max: variant.stock,
      item: {
        variant_id: variant.id,
        product_id: product.id,
        product_title: product.title,
        size: variant.size,
        color: variant.color,
        price: product.price,
        quantity: 1,
        image: thumbUrlFor(product.ai_image_url || product.flat_image_url),
      },
    });
    toast.success("Agregado a tu bolsa", {
      description: `${product.title} · ${variant.size} · ${variant.color}`,
      action: { label: "Ver bolsa", onClick: () => navigate("/carrito") },
    });
    return true;
  };
}
