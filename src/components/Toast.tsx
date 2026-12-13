import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastVariant = "info" | "success" | "warning" | "error";

export interface ToastMessage {
  id: number;
  message: string;
  variant?: ToastVariant;
}

export interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  durationMs?: number;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { borderClass: string; iconClass: string; Icon: typeof Info }
> = {
  info: {
    borderClass: "border-accent-secondary/40",
    iconClass: "text-accent-secondary",
    Icon: Info,
  },
  success: {
    borderClass: "border-accent/40",
    iconClass: "text-accent",
    Icon: CheckCircle2,
  },
  warning: {
    borderClass: "border-warning/50",
    iconClass: "text-warning",
    Icon: AlertTriangle,
  },
  error: {
    borderClass: "border-marker/50",
    iconClass: "text-marker",
    Icon: XCircle,
  },
};

const DEFAULT_TOAST_DURATION_MS = 3500;

export function Toast({
  toast,
  onDismiss,
  durationMs = DEFAULT_TOAST_DURATION_MS,
}: ToastProps) {
  useEffect(() => {
    if (!toast) {
      return;
    }

    const timer = window.setTimeout(() => {
      onDismiss();
    }, durationMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [toast, durationMs, onDismiss]);

  if (!toast) {
    return null;
  }

  const variant = toast.variant ?? "info";
  const { borderClass, iconClass, Icon } = VARIANT_STYLES[variant];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md pointer-events-auto"
    >
      <div
        className={`hud-surface ${borderClass} rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${iconClass}`} aria-hidden="true" />
        <p className="text-sm text-text-primary flex-1 leading-snug">
          {toast.message}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar notificação"
          className="p-1 rounded-lg text-text-secondary hover:text-text-primary hover:bg-border/30 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
