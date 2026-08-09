"use client";

import { useEffect } from "react";

interface SnackbarProps {
  message: string;
  type?: "success" | "error" | "info";
  onClose: () => void;
  duration?: number;
}

export function Snackbar({
  message,
  type = "info",
  onClose,
  duration = 4000,
}: SnackbarProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const colors = {
    success: "bg-emerald-600",
    error: "bg-red-600",
    info: "bg-slate-800",
  };

  return (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
      <div
        className={`flex items-center gap-4 rounded-xl px-5 py-3 text-sm text-white shadow-lg ${colors[type]}`}
      >
        <span>{message}</span>
        <button onClick={onClose} className="font-bold opacity-80 hover:opacity-100">
          ×
        </button>
      </div>
    </div>
  );
}
