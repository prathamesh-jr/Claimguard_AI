import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ShieldAlert,
  FileCheck2,
  Gauge,
  IndianRupee,
  ArrowRight,
  AlertCircle,
  Loader2,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import AppLayout from "../components/AppLayout";
import ClaimActionModal from "../components/ClaimActionModal";
import { ScoreBar, StatusBadge } from "../components/RiskBadge";
import { api } from "../api/client";
import { formatCompactCurrency, formatCurrency, formatDate } from "../utils/format";

const STATUS_GRADIENT_IDS = {
  Approved: "url(#donutEmerald)",
  Review: "url(#donutAmber)",
  Suspicious: "url(#donutRose)",
};

const STATUS_COLORS = {
  Approved: "#059669",
  Review: "#D97706",
  Suspicious: "#E11D48",
};

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-2xl px-3.5 py-2.5 text-xs space-y-1.5"
      style={{
        background: "rgba(242, 246, 251, 0.96)",
        border: "1px solid #ffffff",
        boxShadow: "8px 8px 18px #c3cedd, -6px -6px 14px #ffffff",
      }}
    >
      {label && <div className="font-extrabold text-slate-900 pb-1 border-b border-slate-200/80">{label}</div>}
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: STATUS_COLORS[entry.name] || entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-extrabold text-slate-900 tabular-nums">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [barView, setBarView] = useState("monthly");

  const [modalState, setModalState] = useState({
    open: false,
    mode: "single",
    claim: null,
  });

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/dashboard/stats");
      setStats(data);
    } catch (err) {
      setError(err.response?.data?.error || "Unable to load dashboard analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const kpis = stats?.kpis || {
    totalClaims: 0,
    suspiciousCount: 0,
    highRiskCount: 0,
    reviewCount: 0,
    approvedCount: 0,
    avgAnomalyScore: 0,
    totalExposure: 0,
    flaggedExposure: 0,
    suspiciousRate: 0,
    fraudRate: 0,
  };

  const suspiciousTotal = kpis.suspiciousCount ?? kpis.highRiskCount ?? 0;
  const suspiciousPct = kpis.suspiciousRate ?? kpis.fraudRate ?? 0;

  const pieData = (stats?.statusDistribution || [])
    .map((d) => ({ ...d, name: d.name === "High Risk" ? "Suspicious" : d.name }))
    .filter((d) => d.value > 0);

  const barData =
    barView === "monthly"
      ? (stats?.monthlyTrends || []).map((m) => ({
          ...m,
          suspicious: m.suspicious ?? m.highRisk ?? 0,
        }))
      : (stats?.categoryBreakdown || []).map((c) => ({
          label: c.category,
          approved: c.approved,
          review: c.review,
          suspicious: c.suspicious ?? c.highRisk ?? 0,
        }));

  const maxDriverCount = Math.max(1, ...(stats?.topRiskDrivers || []).map((d) => d.occurrences));

  return (
    <AppLayout
      title="Motor Fraud Dashboard"
      subtitle="Indian Motor Insurance monitoring and claim intelligence"
      onOpenNewClaim={() => setModalState({ open: true, mode: "single", claim: null })}
      onOpenBatchUpload={() => setModalState({ open: true, mode: "batch", claim: null })}
    >
      {error && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl neu-inset-sm px-4 py-3 text-xs font-medium text-rose-700 border border-rose-200/60">
          <span className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span className="truncate">{error}</span>
          </span>
          <button
            type="button"
            onClick={fetchStats}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg neu-btn text-xs font-bold text-slate-700 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {loading && !stats ? (
        <div className="h-72 flex flex-col items-center justify-center gap-3 text-slate-500">
          <div className="w-12 h-12 rounded-2xl neu-card-sm flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
          </div>
          <span className="type-small font-semibold">Aggregating motor claim telemetry...</span>
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5">
            <KpiCard
              label="Total Claims"
              value={kpis.totalClaims.toLocaleString("en-IN")}
              hint={`${kpis.approvedCount} approved · ${kpis.reviewCount} review`}
              icon={FileCheck2}
              tone="indigo"
            />
            <KpiCard
              label="Suspicious Claims"
              value={suspiciousTotal.toLocaleString("en-IN")}
              hint={`${suspiciousPct}% suspicious rate`}
              icon={ShieldAlert}
              tone="rose"
            />
            <KpiCard
              label="Avg Risk Score"
              value={kpis.avgAnomalyScore.toFixed(1)}
              hint="Suspicious ≥ 70 / 100"
              icon={Gauge}
              tone="amber"
            />
            <KpiCard
              label="Suspicious Value"
              value={formatCompactCurrency(kpis.flaggedExposure)}
              hint={`of ${formatCompactCurrency(kpis.totalExposure)} total`}
              icon={IndianRupee}
              tone="emerald"
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Upgraded Grouped/Rounded Gradient Bar Chart */}
            <div className="lg:col-span-8 neu-card neu-spotlight rounded-3xl p-4 sm:p-6 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div className="min-w-0">
                  <h2 className="type-h3 text-slate-900">Motor Claim Risk Volume</h2>
                  <p className="type-small text-slate-500 mt-0.5">
                    Approved, Review &amp; Suspicious volume across{" "}
                    {barView === "monthly" ? "months" : "vehicle segments"}
                  </p>
                </div>
                <div className="inline-flex rounded-xl neu-inset-sm p-1 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setBarView("monthly")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      barView === "monthly"
                        ? "neu-card-sm text-brand-700"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBarView("category")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      barView === "category"
                        ? "neu-card-sm text-brand-700"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Vehicle Type
                  </button>
                </div>
              </div>

              <div className="neu-inset rounded-2xl p-2 sm:p-4">
                {barData.length === 0 ? (
                  <EmptyChart text="No claim data yet. Submit a motor claim or upload a CSV to populate trends." />
                ) : (
                  <div className="h-60 sm:h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={barData}
                        barGap={5}
                        barCategoryGap="24%"
                        margin={{ top: 12, right: 10, left: -18, bottom: 2 }}
                      >
                        <defs>
                          <linearGradient id="barEmerald" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#34D399" />
                            <stop offset="100%" stopColor="#047857" />
                          </linearGradient>
                          <linearGradient id="barAmber" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#FCD34D" />
                            <stop offset="100%" stopColor="#D97706" />
                          </linearGradient>
                          <linearGradient id="barRose" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#FB7185" />
                            <stop offset="100%" stopColor="#BE123C" />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#cbd5e1" strokeOpacity={0.75} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
                          axisLine={false}
                          tickLine={false}
                          dy={6}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(99, 102, 241, 0.06)", radius: 10 }} />
                        <Bar dataKey="approved" name="Approved" fill="url(#barEmerald)" radius={[8, 8, 4, 4]} maxBarSize={24} />
                        <Bar dataKey="review" name="Review" fill="url(#barAmber)" radius={[8, 8, 4, 4]} maxBarSize={24} />
                        <Bar dataKey="suspicious" name="Suspicious" fill="url(#barRose)" radius={[8, 8, 4, 4]} maxBarSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 mt-4 text-xs text-slate-600">
                <LegendDot color="#059669" label="Approved (<40)" />
                <LegendDot color="#D97706" label="Review (40–69)" />
                <LegendDot color="#E11D48" label="Suspicious (≥70)" />
              </div>
            </div>

            {/* Upgraded Gradient Rounded Donut Chart */}
            <div className="lg:col-span-4 neu-card neu-spotlight rounded-3xl p-4 sm:p-6 flex flex-col min-w-0">
              <div>
                <h2 className="type-h3 text-slate-900">Risk Distribution</h2>
                <p className="type-small text-slate-500 mt-0.5">Claims share per decision tier</p>
              </div>

              {pieData.length === 0 ? (
                <EmptyChart text="No scored claims yet." />
              ) : (
                <div className="relative h-56 my-3 flex items-center justify-center">
                  <div className="absolute w-48 h-48 rounded-full neu-inset pointer-events-none" />
                  <div className="absolute w-28 h-28 rounded-full neu-card-sm pointer-events-none" />
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <defs>
                        <linearGradient id="donutEmerald" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#34D399" />
                          <stop offset="100%" stopColor="#047857" />
                        </linearGradient>
                        <linearGradient id="donutAmber" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#FCD34D" />
                          <stop offset="100%" stopColor="#D97706" />
                        </linearGradient>
                        <linearGradient id="donutRose" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#FB7185" />
                          <stop offset="100%" stopColor="#BE123C" />
                        </linearGradient>
                      </defs>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={86}
                        paddingAngle={5}
                        cornerRadius={10}
                        stroke="#E8EEF5"
                        strokeWidth={3}
                      >
                        {pieData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={STATUS_GRADIENT_IDS[entry.name] || "#6366F1"}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="type-kpi text-slate-900">{kpis.totalClaims}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Claims
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-auto pt-3 space-y-2.5 border-t border-white/70">
                {(stats?.statusDistribution || []).map((rawItem) => {
                  const name = rawItem.name === "High Risk" ? "Suspicious" : rawItem.name;
                  const pct =
                    kpis.totalClaims > 0 ? Math.round((rawItem.value / kpis.totalClaims) * 100) : 0;
                  return (
                    <div key={name} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: STATUS_COLORS[name],
                            boxShadow: `0 0 8px ${STATUS_COLORS[name]}80`,
                          }}
                        />
                        {name}
                      </span>
                      <span className="text-slate-600 tabular-nums text-right truncate">
                        <strong className="text-slate-900">{rawItem.value}</strong> ({pct}%) ·{" "}
                        {formatCompactCurrency(rawItem.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Top Risk Drivers */}
            <div className="lg:col-span-5 neu-card neu-spotlight rounded-3xl p-4 sm:p-6 min-w-0">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl neu-icon-well flex items-center justify-center text-brand-600 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="type-h3 text-slate-900 truncate">Top SHAP Risk Drivers</h2>
                  <p className="type-small text-slate-500 truncate">
                    Frequent signals pushing claims toward suspicious
                  </p>
                </div>
              </div>

              {(stats?.topRiskDrivers || []).length === 0 ? (
                <div className="type-small text-slate-500 py-8 text-center">
                  No flagged risk drivers aggregated yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {stats.topRiskDrivers.map((driver) => (
                    <div key={driver.label}>
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-bold text-slate-800 truncate">{driver.label}</span>
                        <span className="text-slate-500 tabular-nums shrink-0">
                          {driver.occurrences} · <strong className="text-rose-600">+{driver.avgImpact}%</strong>
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full neu-inset-sm p-[2px] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(12, (driver.occurrences / maxDriverCount) * 100)}%`,
                            background: "linear-gradient(90deg, #F59E0B, #E11D48)",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Suspicious Claims */}
            <div className="lg:col-span-7 neu-card rounded-3xl p-4 sm:p-6 flex flex-col min-w-0">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <h2 className="type-h3 text-slate-900 truncate">Top Suspicious Claims</h2>
                  <p className="type-small text-slate-500 truncate">
                    Click any claim to inspect SHAP explanations
                  </p>
                </div>
                <Link
                  to="/suspicious"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 neu-btn shrink-0"
                >
                  SHAP Lab <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {(stats?.recentFlagged || []).length === 0 ? (
                <div className="type-small text-slate-500 py-8 text-center">
                  No suspicious claims yet. Submit a claim to see AI triage results here.
                </div>
              ) : (
                <>
                  <div className="md:hidden space-y-3">
                    {stats.recentFlagged.map((c) => (
                      <div
                        key={c._id}
                        role="button"
                        tabIndex={0}
                        data-interactive="true"
                        onClick={() => setModalState({ open: true, mode: "insights", claim: c })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            setModalState({ open: true, mode: "insights", claim: c });
                          }
                        }}
                        className="neu-card-sm rounded-2xl p-3.5 space-y-2.5 active:scale-[0.99] transition-transform cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {c.claimantName || c.policyNumber}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {c.vehicleRegNo ? `${c.vehicleRegNo} · ` : ""}
                              {c.claimCategory}
                            </div>
                          </div>
                          <StatusBadge status={c.status} />
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                            {formatCurrency(c.totalClaimAmount)}
                          </span>
                          <ScoreBar score={c.anomalyScore} compact />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-slate-500 font-bold border-b border-white/80">
                          <th className="pb-3 pr-3">Claim / Vehicle</th>
                          <th className="pb-3 px-3">Amount</th>
                          <th className="pb-3 px-3">Risk Score</th>
                          <th className="pb-3 pl-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300/40">
                        {stats.recentFlagged.map((c) => (
                          <tr
                            key={c._id}
                            data-interactive="true"
                            onClick={() => setModalState({ open: true, mode: "insights", claim: c })}
                            className="hover:bg-white/45 cursor-pointer transition-colors"
                          >
                            <td className="py-3.5 pr-3">
                              <div className="font-bold text-slate-900">
                                {c.claimantName || c.policyNumber}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {c.vehicleRegNo ? `${c.vehicleRegNo} · ` : ""}
                                {c.claimCategory} · {formatDate(c.incidentDate)}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-bold text-slate-900 whitespace-nowrap tabular-nums">
                              {formatCurrency(c.totalClaimAmount)}
                            </td>
                            <td className="py-3.5 px-3">
                              <ScoreBar score={c.anomalyScore} compact />
                            </td>
                            <td className="py-3.5 pl-3 text-right">
                              <StatusBadge status={c.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ClaimActionModal
        open={modalState.open}
        initialMode={modalState.mode}
        initialClaim={modalState.claim}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        onSuccess={() => fetchStats()}
      />
    </AppLayout>
  );
}

function KpiCard({ label, value, hint, icon: Icon, tone }) {
  const tones = {
    indigo: "text-brand-600",
    rose: "text-rose-600",
    amber: "text-amber-600",
    emerald: "text-emerald-600",
  };
  return (
    <div className="neu-card neu-spotlight rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 min-w-0">
      <div className="min-w-0 order-2 sm:order-1">
        <div className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">{label}</div>
        <div className="type-kpi text-slate-900 mt-1 truncate">{value}</div>
        <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 truncate">{hint}</div>
      </div>
      <div
        className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl neu-icon-well flex items-center justify-center shrink-0 order-1 sm:order-2 ${tones[tone]}`}
      >
        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
      </div>
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      <span
        className="w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}66` }}
      />
      {label}
    </span>
  );
}

function EmptyChart({ text }) {
  return (
    <div className="h-56 flex items-center justify-center text-center type-small text-slate-500 px-6">
      {text}
    </div>
  );
}
