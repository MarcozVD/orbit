import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({ children, className, ...props }: Menu.DropdownMenuContentProps) {
  return (
    <Menu.Portal>
      <Menu.Content
        sideOffset={8}
        className={cn("z-50 min-w-56 rounded-card border border-border bg-surface p-1.5", className)}
        {...props}
      >
        {children}
      </Menu.Content>
    </Menu.Portal>
  );
}

export function DropdownMenuItem({ children, className, ...props }: Menu.DropdownMenuItemProps & { children: ReactNode }) {
  return (
    <Menu.Item
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-control px-3 py-1.5 text-sm outline-none data-[highlighted]:bg-muted data-[disabled]:pointer-events-none [&_svg]:size-4",
        className,
      )}
      {...props}
    >
      {children}
    </Menu.Item>
  );
}

export const DropdownMenuLabel = ({ children }: { children: ReactNode }) => (
  <Menu.Label className="label-mono px-3 py-1.5">{children}</Menu.Label>
);
