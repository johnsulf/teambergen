import Image from "next/image";
import { cn } from "@/lib/utils";

/** Produktbilde som fyller forelderen. Uten bilde vises spørsmålstegnet fra logoen. */
export function ProductImage({
  src,
  alt = "",
  sizes,
  priority,
  className,
}: {
  src: string | null;
  alt?: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <span aria-hidden className="absolute inset-0 grid place-items-center font-brand text-5xl text-primary">
        ?
      </span>
    );
  }
  return (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} />
  );
}
