import type { ReactNode } from "react";
import { toast } from "sonner";
import { Toaster } from "@/ui/sonner";

/** Toasts come from shadcn's Sonner; this keeps the `useToast()(text, tone)` call the app already uses. */
const push = (text: string, tone: "ok" | "error" = "ok") => (tone === "error" ? toast.error(text) : toast.success(text));
export const useToast = () => push;

/**
 * A toast that offers something instead of reporting it (T50 Q29): one main action and a way to stop
 * these offers. It stays a little longer so the person can read and decide.
 */
export function offerToast(text: string, options: { description?: string; action: { label: string; onClick: () => void }; dismiss?: { label: string; onClick: () => void } }) {
  return toast(text, {
    description: options.description,
    duration: 9000,
    action: options.action,
    cancel: options.dismiss,
  });
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster position="bottom-center" />
    </>
  );
}
