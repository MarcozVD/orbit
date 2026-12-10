import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Graphite: the everyday solid button. */
        default: "bg-foreground text-background hover:opacity-90",
        /** Sky blue: the one main action of a screen. */
        accent: "bg-accent text-accent-foreground hover:opacity-90",
        soft: "bg-accent-soft text-accent hover:opacity-80",
        outline: "border border-border bg-surface hover:bg-muted",
        ghost: "hover:bg-muted",
        danger: "bg-danger-soft text-danger hover:opacity-80",
      },
      size: { default: "h-10 px-4", sm: "h-8 px-3 text-[13px]", icon: "size-10", iconSm: "size-8" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * Icon shown in its own small box inside the button, at the end (the "get started" look: a solid
   * 8 px button with an inset square for the icon, which nudges forward on hover).
   */
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, icon, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    if (icon && !asChild) {
      return (
        <button ref={ref} className={cn(buttonVariants({ variant, size }), "group gap-2.5 pr-1.5", size === "sm" && "pr-1", className)} {...props}>
          <span>{children}</span>
          <span className={cn("flex items-center justify-center rounded-field bg-current/15", size === "sm" ? "size-5" : "size-7")} aria-hidden>
            <span className="flex transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none [&_svg]:size-3.5">{icon}</span>
          </span>
        </button>
      );
    }
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props}>
        {children}
      </Comp>
    );
  },
);
Button.displayName = "Button";
