import type { ComponentProps } from "react";

/** Foto em AVIF quando já convertida, com o WebP de reserva para navegador antigo. */
export function Picture({ src, ...props }: ComponentProps<"img"> & { src: string }) {
  if (!src.endsWith(".avif")) return <img src={src} {...props} />;
  return <picture className="contents"><source srcSet={src} type="image/avif" /><img src={src.replace(/avif$/, "webp")} {...props} /></picture>;
}
