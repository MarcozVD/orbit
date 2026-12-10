import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "../lib/utils";

export function Avatar({ name, className, src }: { name: string; className?: string; src?: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <AvatarPrimitive.Root
      className={cn("inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft", className)}
    >
      {src ? <AvatarPrimitive.Image src={src} alt={name} className="size-full object-cover" /> : null}
      <AvatarPrimitive.Fallback className="text-xs font-semibold text-accent">{initials}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
