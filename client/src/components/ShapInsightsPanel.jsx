import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  Save,
  Info,
} from "lucide-react";
import { api } from "../api/client";
import { formatCurrency, formatDate, getRiskMeta } from "../utils/format";
import { StatusBadge } from "./RiskBadge";

export default function ShapInsightsPanel({ claim, onUpdated, compactHeader = false }) {
  const [reviewState, setReviewState] = useState(claim?.reviewState || "Open");
  const [notes, setNotes] = useState(claim?.notes || "");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setReviewState(claim?.reviewState || "Open");
    setNotes(claim?.notes || "");
    setSavedNotice("");
    setError("");
  }, [claim?._id, claim?.claimId, claim?.reviewState, claim?.notes]);

  if (!claim) return null;

  const meta = getRiskMeta(claim.anomalyScore);
  const reasons = Array.isArray(claim.shapReasons) ? claim.shapReasons : [];
  const maxAbsImpact = Math.max(10, ...reasons.map((r) => Math.abs(Number(r.impact || 0))));
  const canPersistUpdate = Boolean(claim._id);

  const chartData = reasons.map((r) => {
    const signed =
      r.direction === "increases_risk" || Number(r.impact) > 0
        ? Math.abs(Number(r.impact || 0))
        : -Math.abs(Number(r.impact || 0));
    return {
      name: r.label.length > 26 ? r.label.slice(0, 24) + "…" : r.label,
      fullLabel: r.label,
      impact: Number(signed.toFixed(1)),
      reason: r.reason,
    };
  });

  const handleSaveReview = async () => {
    if (!canPersistUpdate) return;
    setSaving(true);
    setError("");
    setSavedNotice("");
    try {
      const { data } = await api.patch(`/claims/${claim._id}`, { reviewState, notes });
      setSavedNotice("Case status saved.");
      onUpdated?.(data.claim);
    } catch (err) {
      setError(err.response?.data?.error || "Could not update case status.");
    } finally {
      setSaving(false);
    }
  };

  const StatusIcon =
    claim.status === "Suspicious" || claim.status === "High Risk"
      ? ShieldAlert
      : claim.status === "Review"
      ? AlertTriangle
      : CheckCircle2;

  return (
    <div className="space-y-4">
      {/* Score Summary Card */}
      <div className="neu-card rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
              style={{
                background: `linear-gradient(145deg, ${meta.color}, ${meta.color}cc)`,
                boxShadow: `0 6px 16px ${meta.color}4d`,
              }}
            >
              <StatusIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="type-h3 text-slate-900 truncate">
                  {claim.claimId || claim.policyNumber || "Scored Claim"}
                </span>
                <StatusBadge status={claim.status} />
              </div>
              <p className="type-small text-slate-600 mt-1 break-words">
                {claim.claimantName || "Policyholder"}
                {claim.vehicleRegNo ? ` · ${claim.vehicleRegNo}` : ""} · {claim.policyNumber} ·{" "}
                {claim.claimCategory}
                {claim.policyType ? ` (${claim.policyType})` : ""} ·{" "}
                <strong className="text-slate-900">{formatCurrency(claim.totalClaimAmount)}</strong>
              </p>
              {!compactHeader && (
                <p className="text-[11px] text-slate-500 mt-1">
                  {claim.incidentType} ({claim.incidentSeverity}) · {formatDate(claim.incidentDate)}
                  {claim.idvAmount > 0 ? ` · IDV: ${formatCurrency(claim.idvAmount)}` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="neu-inset rounded-2xl px-4 py-2.5 flex items-baseline justify-between sm:flex-col sm:items-end shrink-0">
            <div className="type-micro text-slate-500">Risk Score</div>
            <div className="type-kpi leading-none mt-1" style={{ color: meta.color }}>
              {Number(claim.anomalyScore || 0).toFixed(1)}
              <span className="text-xs font-bold text-slate-400"> / 100</span>
            </div>
          </div>
        </div>

        {/* Threshold gauge bar */}
        <div className="mt-4">
          <div className="relative h-3.5 rounded-full neu-inset-sm p-[2.5px] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700 ease-spring"
              style={{
                width: `${Math.max(4, Math.min(100, Number(claim.anomalyScore || 0)))}%`,
                background:
                  claim.anomalyScore >= 70
                    ? "linear-gradient(90deg, #F43F5E, #BE123C)"
                    : claim.anomalyScore >= 40
                    ? "linear-gradient(90deg, #FBBF24, #D97706)"
                    : "linear-gradient(90deg, #34D399, #059669)",
                boxShadow: `0 0 10px ${meta.color}66`,
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-slate-900/65"
              style={{ left: "70%" }}
              title="Suspicious Threshold (70)"
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-amber-600/65"
              style={{ left: "40%" }}
              title="Review Threshold (40)"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-500 mt-2">
            <span>0 · Approved</span>
            <span>40 · Review</span>
            <span>70 · Suspicious</span>
            <span className="tabular-nums">
              MSE: {Number(claim.reconstructionError || 0).toFixed(4)} (Thresh:{" "}
              {Number(claim.threshold || 0.05).toFixed(4)})
            </span>
          </div>
        </div>
      </div>

      {/* Narrative excerpt */}
      {claim.claimDescription && (
        <div className="rounded-2xl neu-inset px-4 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 mb-1">
            <Info className="w-3.5 h-3.5 text-brand-600 shrink-0" />
            Incident &amp; Surveyor Narrative (TF-IDF)
          </div>
          <p className="type-small text-slate-700 leading-relaxed">{claim.claimDescription}</p>
        </div>
      )}

      {/* Diverging SHAP Impact Graph */}
      {chartData.length > 0 && (
        <div className="neu-card rounded-3xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h4 className="type-h3 text-slate-900">SHAP Impact Chart</h4>
              <p className="text-[11px] text-slate-500">
                Directional feature contributions pushing risk up (+) or down (−)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold shrink-0">
              <span className="flex items-center gap-1.5 text-rose-600">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Increases Risk
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Reduces Risk
              </span>
            </div>
          </div>

          <div className="neu-inset rounded-2xl p-2 sm:p-3">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 6, right: 18, left: 6, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="shapPosGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#FB7185" />
                      <stop offset="100%" stopColor="#BE123C" />
                    </linearGradient>
                    <linearGradient id="shapNegGrad" x1="1" y1="0" x2="0" y2="0">
                      <stop offset="0%" stopColor="#34D399" />
                      <stop offset="100%" stopColor="#047857" />
                    </linearGradient>
                  </defs>
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fill: "#64748B", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={145}
                    tick={{ fontSize: 10, fill: "#334155", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={0} stroke="#94A3B8" strokeWidth={1.5} />
                  <Tooltip
                    formatter={(val) => [`${val > 0 ? "+" : ""}${val}%`, "SHAP Impact"]}
                    labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullLabel || ""}
                    contentStyle={{
                      borderRadius: 14,
                      background: "#f2f6fb",
                      border: "1px solid #ffffff",
                      boxShadow: "6px 6px 14px #c3cedd, -6px -6px 14px #ffffff",
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="impact" radius={[6, 6, 6, 6]} barSize={18}>
                    {chartData.map((entry, i) => (
                      <Cell
                        key={`cell-${i}`}
                        fill={entry.impact >= 0 ? "url(#shapPosGrad)" : "url(#shapNegGrad)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Feature Driver Cards */}
      <div>
        <h4 className="type-h3 text-slate-900 mb-2.5">Feature Attribution Breakdown</h4>
        {reasons.length === 0 ? (
          <div className="rounded-2xl neu-inset p-6 text-center type-small text-slate-500">
            No SHAP reason breakdown recorded for this claim.
          </div>
        ) : (
          <div className="space-y-2.5">
            {reasons.map((item, idx) => {
              const increases = item.direction === "increases_risk" || Number(item.impact) > 0;
              const pct = Math.min(100, (Math.abs(Number(item.impact || 0)) / maxAbsImpact) * 100);
              return (
                <div key={`${item.feature}-${idx}`} className="neu-card-sm rounded-2xl p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {increases ? (
                        <TrendingUp className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-slate-900 break-words">
                        {item.label}
                      </span>
                      {item.displayValue && (
                        <span className="px-2 py-0.5 rounded-md neu-inset-sm text-[10px] font-bold text-slate-600 shrink-0">
                          {item.displayValue}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-extrabold tabular-nums shrink-0 ${
                        increases ? "text-rose-600" : "text-emerald-600"
                      }`}
                    >
                      {increases ? "+" : "-"}
                      {Math.abs(Number(item.impact || 0)).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full neu-inset-sm p-[1.5px] overflow-hidden mb-1.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(6, pct)}%`,
                        background: increases
                          ? "linear-gradient(90deg, #FB7185, #E11D48)"
                          : "linear-gradient(90deg, #34D399, #059669)",
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">{item.reason}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Investigator Case Status Controls */}
      {canPersistUpdate && (
        <div className="neu-card-sm rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="type-micro text-slate-700">Case Status &amp; Investigation Notes</h4>
            {savedNotice && <span className="text-xs font-bold text-emerald-600">{savedNotice}</span>}
          </div>
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                Case Status
              </label>
              <select
                value={reviewState}
                onChange={(e) => setReviewState(e.target.value)}
                className="neu-input px-3 py-2.5 text-xs font-semibold text-slate-800"
              >
                <option value="Open">Open</option>
                <option value="Escalated">Escalated</option>
                <option value="Cleared">Cleared</option>
                <option value="Confirmed Fraud">Confirmed Fraud</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                Investigator Notes
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add surveyor note, FIR / GD number, or next SIU step..."
                  className="neu-input flex-1 px-3 py-2.5 text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleSaveReview}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold neu-btn-dark disabled:opacity-60 shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
