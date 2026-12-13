import { useCallback, useState } from "react";
import type { ToastKind, ToastMessage } from "../components/Toast";

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const addToast = useCallback((message: string, kind: ToastKind = "info") => {
    setToasts((current) => [...current, { id: crypto.randomUUID(), message, kind }]);
  }, []);
  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  return { toasts, addToast, dismissToast };
}
