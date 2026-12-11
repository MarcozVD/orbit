import type { ReactNode } from "react";
import { toast } from "sonner";
import { Toaster } from "@/ui/sonner";

/** Toasts come from shadcn's Sonner; this keeps the `useToast()(text, tone)` call the app already uses. */
const push = (text: string, tone: "ok" | "error" = "ok") => (tone === "error" ? toast.error(text) : toast.success(text));
export const useToast = () => push;

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster position="bottom-center" />
    </>
  );
}
