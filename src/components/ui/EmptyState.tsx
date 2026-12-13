"use client";

import React from "react";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center px-6 ${
        compact ? "py-10" : "py-14"
      }`}
    >
      <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-4 text-[#10b982] shadow-inner">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-slate-100 tracking-tight">
        {title}
      </h3>
      <p className="text-xs text-slate-400 mt-1.5 max-w-sm leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-xl bg-[#10b982] hover:bg-[#0ea572] text-slate-950 font-bold text-xs transition-colors shadow-md shadow-[#10b982]/15"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
