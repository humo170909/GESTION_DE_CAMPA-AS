import type { ReactNode } from "react";

// Los slugs son dinámicos (vienen de la base de datos); cada subárbol aplica su guarda.
export default function BusinessLayout({ children }: { children: ReactNode }) {
  return children;
}
