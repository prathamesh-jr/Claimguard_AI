import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldAlert,
  Sparkles,
  Search,
  AlertCircle,
  Loader2,
  RefreshCw,
  ArrowLeft,
  Gauge,
  IndianRupee,
  ClipboardCheck,
} from "lucide-react";
import AppLayout from "../components/AppLayout";
import ClaimActionModal from "../components/ClaimActionModal";
import ShapInsightsPanel from "../components/ShapInsightsPanel";
import { ReviewStateBadge, ScoreBar, StatusBadge } from "../components/RiskBadge";
import { api } from "../api/client";
import { formatCompactCurrency, formatCurrency, formatDate } from "../utils/format";

export default function SuspiciousClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [tierFilter, setTierFilter] = useState("Suspicious"); // "Suspicious" | "Suspicious,Review"
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [modalState, setModalState] = useState({ open: false, mode: "single", claim: null });

  const fetchFlagged = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        status: tierFilter,
        sortBy: "anomalyScore",
        sortOrder: "desc",
        limit: 50,
      };
      if (search.trim()) params.search = search.trim();

      const { data } = await api.get("/claims", { params });
      const items = data.items || [];
      setClaims(items);
      setSelectedId((prev) => {
        if (prev && items.some((c) => c._id === prev)) return prev;
        return items[0]?._id || null;
      });
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load suspicious claims.");
    } finally {
      setLoading(false);
    }
  }, [tierFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => fetchFlagged(), 180);
    return () => clearTimeout(t);
  }, [fetchFlagged]);

  const selectedClaim = claims.find((c) => c._id === selectedId) || claims[0] || null;
  const suspiciousOnlyCount = claims.filter((c) => c.status === "Suspicious" || c.status === "High Risk").length;
  const totalAmount = claims.reduce((sum, c) => sum + Number(c.totalClaimAmount || 0), 0);
  const avgScore =
    claims.length > 0
      ? (claims.reduce((sum, c) => sum + Number(c.anomalyScore || 0), 0) / claims.length).toFixed(1)
      : "0.0";
  const confirmedCount = claims.filter((c) => c.reviewState === "Confirmed Fraud").length;

  const handleUpdated = (updated) => {
    if (!updated?._id) return;
    setClaims((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
  };

  return (
    <AppLayout
      title="Suspicious Claims & SHAP Lab"
      subtitle="Dedicated investigation workspace for flagged motor insurance claims"
      onOpenNewClaim={() => setModalState({ open: true, mode: "single", claim: null })}
      onOpenBatchUpload={() => setModalState({ open: true, mode: "batch", claim: null })}
    >
      <div className="space-y-5">
        {/* Top KPI Strip */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5">
          <MiniKpi
            label="Suspicious Queue"
            value={suspiciousOnlyCount}
            hint="Score ≥ 70 threshold"
            icon={ShieldAlert}
            tone="rose"
          />
          <MiniKpi
            label="Queue Exposure"
            value={formatCompactCurrency(totalAmount)}
            hint={`${claims.length} claims in view`}
            icon={IndianRupee}
            tone="indigo"
          />
          <MiniKpi
            label="Avg Risk Score"
            value={avgScore}
            hint="Scale 0–100"
            icon={Gauge}
            tone="amber"
          />
          <MiniKpi
            label="Confirmed Fraud"
            value={confirmedCount}
            hint="Marked in Case Status"
            icon={ClipboardCheck}
            tone="emerald"
          />
        </div>

        {/* Filter Bar */}
        <div className="neu-card rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 max-w-md min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by reg no, claimant, or policy..."
                className="neu-input pl-10 pr-3.5 py-2.5 text-xs"
              />
            </div>

            <div className="inline-flex p-1 rounded-xl neu-inset-sm self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setTierFilter("Suspicious")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  tierFilter === "Suspicious"
                    ? "neu-card-sm text-rose-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Suspicious Only
              </button>
              <button
                type="button"
                onClick={() => setTierFilter("Suspicious,Review")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  tierFilter === "Suspicious,Review"
                    ? "neu-card-sm text-brand-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Suspicious + Review
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchFlagged}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 neu-btn shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-2xl neu-inset-sm px-4 py-3 text-xs font-medium text-rose-700 border border-rose-200/70">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="neu-card rounded-3xl py-16 flex flex-col items-center gap-3 text-slate-500">
            <div className="w-11 h-11 rounded-2xl neu-icon-well flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
            </div>
            <span className="type-small font-semibold">Loading suspicious claims &amp; SHAP profiles...</span>
          </div>
        ) : claims.length === 0 ? (
          <div className="neu-card rounded-3xl py-16 px-4 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl neu-icon-well mx-auto flex items-center justify-center text-emerald-600">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="type-h3 text-slate-900">No suspicious claims in queue</h3>
            <p className="type-small text-slate-500 max-w-md mx-auto">
              Submit a claim using the Suspicious Preset or upload a motor CSV batch to inspect live SHAP attributions here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Queue (hidden on mobile when inspecting detail) */}
            <div
              className={`lg:col-span-4 space-y-3 ${
                mobileDetailOpen ? "hidden lg:block" : "block"
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <span className="type-micro text-slate-500">
                  Flagged Queue ({claims.length})
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  Sorted by score ↓
                </span>
              </div>

              <div className="space-y-3 lg:max-h-[calc(100vh-290px)] lg:overflow-y-auto lg:pr-1">
                {claims.map((c) => {
                  const isActive = selectedClaim?._id === c._id;
                  return (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => {
                        setSelectedId(c._id);
                        setMobileDetailOpen(true);
                      }}
                      className={`w-full text-left rounded-2xl p-4 transition-all duration-200 space-y-2.5 ${
                        isActive
                          ? "neu-card-lg ring-2 ring-brand-500/45"
                          : "neu-card-sm hover:-translate-y-0.5"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {c.claimantName || "Policyholder"}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                            {c.vehicleRegNo ? `${c.vehicleRegNo} · ` : ""}
                            {c.claimCategory}
                          </div>
                        </div>
                        <StatusBadge status={c.status} />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-slate-900 tabular-nums">
                          {formatCurrency(c.totalClaimAmount)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatDate(c.incidentDate)}
                        </span>
                      </div>

                      <ScoreBar score={c.anomalyScore} compact />

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/60">
                        <span className="text-[10px] font-semibold text-slate-500 truncate">
                          {c.shapReasons?.[0]?.label || "View SHAP drivers"}
                        </span>
                        <ReviewStateBadge state={c.reviewState} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right SHAP Investigation Workspace */}
            <div
              className={`lg:col-span-8 min-w-0 ${
                mobileDetailOpen ? "block" : "hidden lg:block"
              }`}
            >
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="lg:hidden mb-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 neu-btn"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Suspicious Queue
              </button>

              {selectedClaim && (
                <ShapInsightsPanel claim={selectedClaim} onUpdated={handleUpdated} />
              )}
            </div>
          </div>
        )}
      </div>

      <ClaimActionModal
        open={modalState.open}
        initialMode={modalState.mode}
        initialClaim={modalState.claim}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        onSuccess={() => fetchFlagged()}
      />
    </AppLayout>
  );
}

function MiniKpi({ label, value, hint, icon: Icon, tone }) {
  const tones = {
    rose: "text-rose-600",
    indigo: "text-brand-600",
    amber: "text-amber-600",
    emerald: "text-emerald-600",
  };
  return (
    <div className="neu-card neu-spotlight rounded-2xl p-4 flex items-start justify-between gap-3 min-w-0">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold text-slate-500 truncate">{label}</div>
        <div className="type-kpi text-slate-900 mt-1 truncate">{value}</div>
        <div className="text-[10px] text-slate-500 mt-0.5 truncate">{hint}</div>
      </div>
      <div
        className={`w-9 h-9 rounded-xl neu-icon-well flex items-center justify-center shrink-0 ${tones[tone]}`}
      >
        <Icon className="w-4 h-4" />
      </div>
    </div>
  );
}
