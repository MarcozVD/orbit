import * as React from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "@/lib/utils";

/**
 * "Get Started" button: a solid button whose chevron box grows over the label on hover.
 * From 21st.dev, by SHSF UI / Ozan (MIT); see `CREDITS.md`. Only the colour tokens (the box takes the
 * button's own text colour at 15 %) and the sizes follow Orbit; the structure is the original.
 */
export function GetStartedButton({ className, children, size = "lg", ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button className={cn("group relative overflow-hidden", className)} size={size} {...props}>
      <span className={cn("transition-opacity duration-500 group-hover:opacity-0", size === "sm" ? "mr-7" : "mr-8")}>{children}</span>
      <i className="absolute right-1 top-1 bottom-1 z-10 grid w-1/4 place-items-center rounded-sm bg-current/15 transition-all duration-500 group-hover:w-[calc(100%-0.5rem)] group-active:scale-95 motion-reduce:transition-none">
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
      </i>
    </Button>
  );
}
