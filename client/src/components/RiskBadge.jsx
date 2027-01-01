import React from "react";
import { getRiskMeta } from "../utils/format";

export function StatusBadge({ status }) {
  const meta = getRiskMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap neu-pill ${meta.textClass}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`}
        style={{ boxShadow: `0 0 6px ${meta.color}` }}
      />
      {meta.label}
    </span>
  );
}

export function ScoreBar({ score, compact = false }) {
  const numeric = Math.max(0, Math.min(100, Number(score || 0)));
  const meta = getRiskMeta(numeric);
  return (
    <div className={`flex items-center gap-2.5 ${compact ? "min-w-[100px]" : "min-w-[132px]"}`}>
      <div className="flex-1 h-2.5 rounded-full neu-inset-sm p-[2px] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-spring ${meta.barClass}`}
          style={{
            width: `${Math.max(4, numeric)}%`,
            boxShadow: `0 0 8px ${meta.color}55`,
          }}
        />
      </div>
      <span className={`text-xs font-extrabold tabular-nums w-8 text-right ${meta.textClass}`}>
        {numeric.toFixed(0)}
      </span>
    </div>
  );
}

export function ReviewStateBadge({ state }) {
  const styles = {
    Open: "text-slate-700",
    Escalated: "text-brand-700",
    Cleared: "text-emerald-700",
    "Confirmed Fraud": "text-rose-700",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold neu-inset-sm whitespace-nowrap ${
        styles[state] || styles.Open
      }`}
    >
      {state || "Open"}
    </span>
  );
}
