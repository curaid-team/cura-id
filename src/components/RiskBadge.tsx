"use client";

import { Activity, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { RiskTier } from "@/lib/types";

interface RiskBadgeProps {
  tier: RiskTier;
  probability: number;
  topDrivers?: string[];
  latencyMs?: number | null;
  compact?: boolean;
}

const TIER_STYLES: Record<
  RiskTier,
  { badge: string; bar: string; border: string; bg: string; label: string }
> = {
  LOW: {
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    bar: "bg-emerald-600",
    border: "border-emerald-200",
    bg: "bg-emerald-50/70",
    label: "Low Risk",
  },
  MODERATE: {
    badge: "bg-amber-100 text-amber-900 border-amber-200",
    bar: "bg-amber-500",
    border: "border-amber-200",
    bg: "bg-amber-50/70",
    label: "Moderate Risk",
  },
  HIGH: {
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    bar: "bg-rose-600",
    border: "border-rose-200",
    bg: "bg-rose-50/70",
    label: "High Risk",
  },
};

export function RiskBadge({
  tier,
  probability,
  topDrivers = [],
  latencyMs,
  compact = false,
}: RiskBadgeProps) {
  const style = TIER_STYLES[tier];
  const pct = Math.round(probability * 1000) / 10;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${style.badge}`}
      >
        {tier === "HIGH" ? (
          <AlertTriangle className="w-3.5 h-3.5" />
        ) : tier === "MODERATE" ? (
          <Activity className="w-3.5 h-3.5" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5" />
        )}
        {style.label} ({pct}%)
      </span>
    );
  }

  return (
    <div className={`rounded-xl border p-4 ${style.border} ${style.bg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${style.badge}`}
          >
            {tier === "HIGH" ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : tier === "MODERATE" ? (
              <Activity className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            {style.label.toUpperCase()}
          </span>
          <span className="text-sm font-mono font-bold text-slate-800">
            P(y=1 | x) = {pct}%
          </span>
        </div>
        {typeof latencyMs === "number" && (
          <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-600 bg-white/80 px-2 py-0.5 rounded border border-slate-200">
            <Clock className="w-3 h-3" />
            {latencyMs} ms (ONNX)
          </span>
        )}
      </div>

      <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-slate-200/80 mb-3">
        <div
          className={`h-full transition-all duration-500 ${style.bar}`}
          style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
        />
      </div>

      {topDrivers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-600 font-medium mr-1">Top Biomarker Drivers:</span>
          {topDrivers.map((driver) => (
            <span
              key={driver}
              className="px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-medium"
            >
              {driver}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}