import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Download,
  Sparkles,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader2,
  ArrowUpDown,
} from "lucide-react";
import AppLayout from "../components/AppLayout";
import ClaimActionModal from "../components/ClaimActionModal";
import { ReviewStateBadge, ScoreBar, StatusBadge } from "../components/RiskBadge";
import { api } from "../api/client";
import { MOTOR_CATEGORIES, formatCurrency, formatDate } from "../utils/format";

export default function ClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);

  const [modalState, setModalState] = useState({ open: false, mode: "single", claim: null });

  const fetchClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        limit: 12,
        sortBy,
        sortOrder,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (categoryFilter) params.category = categoryFilter;

      const { data } = await api.get("/claims", { params });
      setClaims(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load claims table.");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter, sortBy, sortOrder]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchClaims();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchClaims]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
    setPage(1);
  };

  const handleDelete = async (id, label) => {
    if (!window.confirm(`Delete claim ${label}? This action cannot be undone.`)) return;
    try {
      await api.delete(`/claims/${id}`);
      fetchClaims();
    } catch (err) {
      setError(err.response?.data?.error || "Could not delete claim.");
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (categoryFilter) params.category = categoryFilter;

      const response = await api.get("/claims/export", {
        params,
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `claimguard_india_motor_claims_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.error || "CSV export failed.");
    } finally {
      setExporting(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setCategoryFilter("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const hasFilters = Boolean(search || statusFilter || categoryFilter);

  return (
    <AppLayout
      title="Motor Insurance Claim Management"
      subtitle="Search by reg no, filter vehicle segments, inspect SHAP drivers, and export motor CSV"
      onOpenNewClaim={() => setModalState({ open: true, mode: "single", claim: null })}
      onOpenBatchUpload={() => setModalState({ open: true, mode: "batch", claim: null })}
    >
      <div className="space-y-5">
        {/* Soft-UI Filter Toolbar */}
        <div className="neu-card rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 sm:min-w-[220px] sm:max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search claim ID, reg no (MH-02), policy..."
                className="neu-input pl-10 pr-3.5 py-2.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="neu-input px-3 py-2.5 text-xs font-semibold text-slate-700 sm:w-auto"
              >
                <option value="">All Risk Tiers</option>
                <option value="Suspicious">Suspicious (≥70)</option>
                <option value="Review">Review (40–69)</option>
                <option value="Approved">Approved (&lt;40)</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="neu-input px-3 py-2.5 text-xs font-semibold text-slate-700 sm:w-auto"
              >
                <option value="">All Segments</option>
                {MOTOR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start sm:self-auto px-3 py-2 rounded-xl text-xs font-bold text-slate-600 neu-btn"
              >
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting || pagination.total === 0}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold neu-btn-dark disabled:opacity-50 shrink-0"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export CSV
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 rounded-2xl neu-inset-sm px-4 py-3 text-xs font-medium text-rose-700 border border-rose-200/60">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading / Empty State */}
        {loading ? (
          <div className="neu-card rounded-3xl px-4 py-16 text-center text-slate-500 flex flex-col items-center gap-3">
            <div className="w-11 h-11 rounded-2xl neu-icon-well flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
            </div>
            <span className="type-small font-semibold">Loading motor claims...</span>
          </div>
        ) : claims.length === 0 ? (
          <div className="neu-card rounded-3xl px-4 py-16 text-center text-slate-500">
            <p className="type-h3 text-slate-800">No matching claims found</p>
            <p className="type-small mt-1">
              {hasFilters
                ? "Try clearing your search or filter selections."
                : "Submit a new claim or upload a batch CSV to start analyzing."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card Layout (< md) — zero horizontal scrolling! */}
            <div className="md:hidden space-y-3.5">
              {claims.map((c) => (
                <div key={c._id} className="neu-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {c.claimantName || "Policyholder"}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {c.vehicleRegNo ? `${c.vehicleRegNo} · ` : ""}
                        {c.policyNumber}
                      </div>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg neu-inset-sm font-semibold text-slate-700 text-[11px]">
                      {c.claimCategory}
                    </span>
                    <span className="text-slate-500 text-[11px]">{formatDate(c.incidentDate)}</span>
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {formatCurrency(c.totalClaimAmount)}
                    </span>
                  </div>

                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      <span>Risk Score</span>
                      <ReviewStateBadge state={c.reviewState} />
                    </div>
                    <ScoreBar score={c.anomalyScore} />
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/60">
                    <button
                      type="button"
                      onClick={() => setModalState({ open: true, mode: "insights", claim: c })}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-brand-700 neu-btn"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Inspect SHAP
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c._id, c.claimId || c.policyNumber)}
                      aria-label={`Delete claim ${c.claimId || c.policyNumber}`}
                      className="w-10 h-10 rounded-xl neu-btn flex items-center justify-center text-rose-500 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block neu-card rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/80 text-slate-500 font-bold">
                    <tr>
                      <th className="px-5 py-4">Vehicle / Policy</th>
                      <th className="px-4 py-4">Segment</th>
                      <th className="px-4 py-4">
                        <SortBtn
                          label="Incident Date"
                          active={sortBy === "incidentDate"}
                          onClick={() => handleSort("incidentDate")}
                        />
                      </th>
                      <th className="px-4 py-4">
                        <SortBtn
                          label="Amount"
                          active={sortBy === "totalClaimAmount"}
                          onClick={() => handleSort("totalClaimAmount")}
                        />
                      </th>
                      <th className="px-4 py-4">
                        <SortBtn
                          label="Risk Score"
                          active={sortBy === "anomalyScore"}
                          onClick={() => handleSort("anomalyScore")}
                        />
                      </th>
                      <th className="px-4 py-4">Risk Status</th>
                      <th className="px-4 py-4">Case Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300/35">
                    {claims.map((c) => (
                      <tr key={c._id} className="hover:bg-white/45 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-slate-900">
                            {c.claimantName || "Policyholder"}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {c.vehicleRegNo ? `${c.vehicleRegNo} · ` : ""}
                            {c.policyNumber}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex px-2.5 py-1 rounded-lg neu-inset-sm text-slate-700 font-semibold text-[11px] whitespace-nowrap">
                            {c.claimCategory}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 font-medium whitespace-nowrap">
                          {formatDate(c.incidentDate)}
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(c.totalClaimAmount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <ScoreBar score={c.anomalyScore} />
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <ReviewStateBadge state={c.reviewState} />
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setModalState({ open: true, mode: "insights", claim: c })}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-brand-700 neu-btn"
                            >
                              <Sparkles className="w-3 h-3" />
                              SHAP
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(c._id, c.claimId || c.policyNumber)}
                              title="Delete claim"
                              className="w-8 h-8 rounded-xl neu-btn flex items-center justify-center text-slate-500 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination Footer */}
            <div className="neu-card rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing <strong className="text-slate-900">{claims.length}</strong> of{" "}
                <strong className="text-slate-900">{pagination.total}</strong> claims
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-9 h-9 rounded-xl neu-btn flex items-center justify-center disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-bold tabular-nums px-2 neu-inset-sm rounded-xl py-1.5 text-slate-800">
                  {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="w-9 h-9 rounded-xl neu-btn flex items-center justify-center disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ClaimActionModal
        open={modalState.open}
        initialMode={modalState.mode}
        initialClaim={modalState.claim}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        onSuccess={() => fetchClaims()}
      />
    </AppLayout>
  );
}

function SortBtn({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 hover:text-slate-900 transition-colors ${
        active ? "text-brand-600" : ""
      }`}
    >
      {label}
      <ArrowUpDown className="w-3 h-3" />
    </button>
  );
}
