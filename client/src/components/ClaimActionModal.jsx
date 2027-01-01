import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  PlusCircle,
  UploadCloud,
  Sparkles,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { api } from "../api/client";
import {
  INDIAN_AUTHORITIES,
  INDIAN_STATES,
  MOTOR_CATEGORIES,
  MOTOR_INCIDENT_TYPES,
  POLICY_TYPES,
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_HIGH_RISK_CLAIM,
  SAMPLE_NORMAL_CLAIM,
  formatCurrency,
} from "../utils/format";
import ShapInsightsPanel from "./ShapInsightsPanel";
import { StatusBadge, ScoreBar } from "./RiskBadge";

const INITIAL_FORM = {
  policyNumber: "POL-IN-" + Math.floor(100000 + Math.random() * 899999),
  vehicleRegNo: "MH-02-AB-1234",
  policyType: "Comprehensive",
  idvAmount: 750000,
  claimantName: "",
  claimCategory: "Private Car",
  policyState: "MH",
  monthsAsCustomer: 48,
  age: 36,
  policyDeductible: 2000,
  policyAnnualPremium: 15000,
  incidentDate: new Date().toISOString().slice(0, 10),
  incidentType: "Own Damage Collision",
  collisionType: "Front Collision",
  incidentSeverity: "Minor Damage",
  authoritiesContacted: "Police (FIR)",
  incidentHourOfTheDay: 14,
  numberOfVehiclesInvolved: 1,
  propertyDamage: "NO",
  bodilyInjuries: 0,
  witnesses: 1,
  policeReportAvailable: "YES",
  injuryClaim: 0,
  propertyClaim: 12000,
  vehicleClaim: 48000,
  reportDelayDays: 1,
  priorClaimsCount: 0,
  claimDescription: "",
};

export default function ClaimActionModal({
  open,
  initialMode = "single",
  initialClaim = null,
  onClose,
  onSuccess,
}) {
  const [tab, setTab] = useState(initialMode);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [inspectedClaim, setInspectedClaim] = useState(initialClaim);

  const [csvFile, setCsvFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [batchResult, setBatchResult] = useState(null);

  useEffect(() => {
    if (open) {
      setTab(initialMode);
      setInspectedClaim(initialClaim);
      setError("");
      setBatchResult(null);
      setCsvFile(null);
    }
  }, [open, initialMode, initialClaim]);

  // Lock background page scroll & support Escape close
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const computedTotal =
    (Number(form.injuryClaim) || 0) +
    (Number(form.propertyClaim) || 0) +
    (Number(form.vehicleClaim) || 0);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleLoadSample = (sample) => {
    setForm({
      ...sample,
      policyNumber: `POL-IN-${Math.floor(100000 + Math.random() * 899999)}`,
      incidentDate: new Date().toISOString().slice(0, 10),
    });
    setError("");
  };

  const handleSubmitSingle = async (e) => {
    e.preventDefault();
    setError("");
    if (computedTotal <= 0) {
      setError("Total claim amount must be greater than ₹0.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        idvAmount: Number(form.idvAmount || 0),
        monthsAsCustomer: Number(form.monthsAsCustomer),
        age: Number(form.age),
        policyDeductible: Number(form.policyDeductible),
        policyAnnualPremium: Number(form.policyAnnualPremium),
        incidentHourOfTheDay: Number(form.incidentHourOfTheDay),
        numberOfVehiclesInvolved: Number(form.numberOfVehiclesInvolved),
        bodilyInjuries: Number(form.bodilyInjuries),
        witnesses: Number(form.witnesses),
        injuryClaim: Number(form.injuryClaim),
        propertyClaim: Number(form.propertyClaim),
        vehicleClaim: Number(form.vehicleClaim),
        totalClaimAmount: computedTotal,
        reportDelayDays: Number(form.reportDelayDays),
        priorClaimsCount: Number(form.priorClaimsCount),
      };

      const { data } = await api.post("/claims", payload);
      setInspectedClaim(data.claim);
      setTab("insights");
      onSuccess?.(data.claim);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Failed to score claim. Ensure backend and Python ML service (port 5001) are running."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "claimguard_india_motor_sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleBatchUpload = async () => {
    if (!csvFile) {
      setError("Please select a CSV file to upload.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);
      const { data } = await api.post("/claims/batch", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setBatchResult(data);
      onSuccess?.();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Batch scoring failed. Ensure backend and Python ML service (port 5001) are running."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Rendered via portal into document.body so parent transforms/overflow can NEVER clip the modal!
  return createPortal(
    <div
      className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[4px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-5xl max-h-[96dvh] sm:max-h-[94vh] bg-neu-base rounded-t-3xl sm:rounded-3xl shadow-2xl border border-white/80 flex flex-col overflow-hidden animate-neu-rise">
        {/* Compact Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-neu-primary">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="type-micro text-brand-600 leading-none mb-0.5 truncate">
                Motor Insurance Claim Management
              </div>
              <h3 className="type-h3 text-slate-900 truncate leading-tight">
                {tab === "insights"
                  ? "SHAP Risk Insights"
                  : tab === "batch"
                  ? "Batch Motor CSV Upload"
                  : "Submit New Motor Claim"}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl neu-btn flex items-center justify-center text-slate-600 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Soft Recessed Tabs */}
        <div className="px-4 sm:px-6 pt-2.5 pb-1 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex gap-1 p-1 rounded-2xl neu-inset-sm overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => {
                setTab("single");
                setError("");
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                tab === "single" ? "neu-card-sm text-brand-700" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              New Claim
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("batch");
                setError("");
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                tab === "batch" ? "neu-card-sm text-brand-700" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Batch CSV
            </button>
            <button
              type="button"
              disabled={!inspectedClaim}
              onClick={() => {
                if (inspectedClaim) {
                  setTab("insights");
                  setError("");
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                tab === "insights" ? "neu-card-sm text-brand-700" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              SHAP Insights
            </button>
          </div>

          {tab === "single" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleLoadSample(SAMPLE_NORMAL_CLAIM)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-emerald-700 neu-btn"
              >
                Normal Preset
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample(SAMPLE_HIGH_RISK_CLAIM)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-700 neu-btn"
              >
                Suspicious Preset
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body (tightly proportioned to fit comfortably on desktop screens!) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3.5">
          {error && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl neu-inset-sm px-4 py-2.5 text-xs font-medium text-rose-700 border border-rose-200/70">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: SINGLE CLAIM FORM */}
          {tab === "single" && (
            <form onSubmit={handleSubmitSingle} className="space-y-3.5">
              {/* Section 1 */}
              <div className="neu-card rounded-2xl p-3.5 sm:p-4">
                <h4 className="type-micro text-slate-600 mb-2.5">
                  Policy &amp; Vehicle Details (India Motor)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <Field label="Policy Number">
                    <input
                      type="text"
                      required
                      value={form.policyNumber}
                      onChange={(e) => updateField("policyNumber", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Vehicle Reg No (RTO)">
                    <input
                      type="text"
                      placeholder="e.g. MH-02-EQ-4821"
                      value={form.vehicleRegNo}
                      onChange={(e) => updateField("vehicleRegNo", e.target.value.toUpperCase())}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Insured / Claimant Name">
                    <input
                      type="text"
                      placeholder="e.g. Priya Deshmukh"
                      value={form.claimantName}
                      onChange={(e) => updateField("claimantName", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Vehicle Segment">
                    <select
                      value={form.claimCategory}
                      onChange={(e) => updateField("claimCategory", e.target.value)}
                      className={inputCls}
                    >
                      {MOTOR_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Policy Type">
                    <select
                      value={form.policyType}
                      onChange={(e) => updateField("policyType", e.target.value)}
                      className={inputCls}
                    >
                      {POLICY_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="IDV Amount (₹)">
                    <input
                      type="number"
                      min="0"
                      value={form.idvAmount}
                      onChange={(e) => updateField("idvAmount", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="RTO State">
                    <select
                      value={form.policyState}
                      onChange={(e) => updateField("policyState", e.target.value)}
                      className={inputCls}
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.code} — {st.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Tenure (mo)">
                      <input
                        type="number"
                        min="0"
                        value={form.monthsAsCustomer}
                        onChange={(e) => updateField("monthsAsCustomer", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Age">
                      <input
                        type="number"
                        min="18"
                        max="100"
                        value={form.age}
                        onChange={(e) => updateField("age", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                </div>
              </div>

              {/* Section 2: Incident Signals */}
              <div className="neu-card rounded-2xl p-3.5 sm:p-4">
                <h4 className="type-micro text-slate-600 mb-2.5">Incident &amp; Risk Signals</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <Field label="Incident Date">
                    <input
                      type="date"
                      value={form.incidentDate}
                      onChange={(e) => updateField("incidentDate", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Incident Type">
                    <select
                      value={form.incidentType}
                      onChange={(e) => updateField("incidentType", e.target.value)}
                      className={inputCls}
                    >
                      {MOTOR_INCIDENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Damage Severity">
                    <select
                      value={form.incidentSeverity}
                      onChange={(e) => updateField("incidentSeverity", e.target.value)}
                      className={inputCls}
                    >
                      <option>Trivial Damage</option>
                      <option>Minor Damage</option>
                      <option>Major Damage</option>
                      <option>Total Loss</option>
                    </select>
                  </Field>
                  <Field label="Authorities">
                    <select
                      value={form.authoritiesContacted}
                      onChange={(e) => updateField("authoritiesContacted", e.target.value)}
                      className={inputCls}
                    >
                      {INDIAN_AUTHORITIES.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="FIR / GD Entry">
                    <select
                      value={form.policeReportAvailable}
                      onChange={(e) => updateField("policeReportAvailable", e.target.value)}
                      className={inputCls}
                    >
                      <option value="YES">YES</option>
                      <option value="NO">NO</option>
                    </select>
                  </Field>
                  <Field label="Hour (0–23)">
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={form.incidentHourOfTheDay}
                      onChange={(e) => updateField("incidentHourOfTheDay", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Witnesses">
                    <input
                      type="number"
                      min="0"
                      value={form.witnesses}
                      onChange={(e) => updateField("witnesses", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Delay (days)">
                    <input
                      type="number"
                      min="0"
                      value={form.reportDelayDays}
                      onChange={(e) => updateField("reportDelayDays", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Vehicles">
                    <input
                      type="number"
                      min="1"
                      value={form.numberOfVehiclesInvolved}
                      onChange={(e) => updateField("numberOfVehiclesInvolved", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Injuries">
                    <input
                      type="number"
                      min="0"
                      value={form.bodilyInjuries}
                      onChange={(e) => updateField("bodilyInjuries", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Prior Claims">
                    <input
                      type="number"
                      min="0"
                      value={form.priorClaimsCount}
                      onChange={(e) => updateField("priorClaimsCount", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Prop Damage">
                    <select
                      value={form.propertyDamage}
                      onChange={(e) => updateField("propertyDamage", e.target.value)}
                      className={inputCls}
                    >
                      <option value="YES">YES</option>
                      <option value="NO">NO</option>
                    </select>
                  </Field>
                </div>
              </div>

              {/* Section 3: Financial Breakdown + Narrative side-by-side */}
              <div className="neu-card rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="type-micro text-slate-600">
                    Financials &amp; Surveyor Narrative
                  </h4>
                  <div className="text-xs font-extrabold text-slate-900 neu-inset-sm px-3 py-1 rounded-lg tabular-nums">
                    Total Claim: {formatCurrency(computedTotal)}
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <Field label="OD / Vehicle (₹)">
                      <input
                        type="number"
                        min="0"
                        value={form.vehicleClaim}
                        onChange={(e) => updateField("vehicleClaim", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="TP Property (₹)">
                      <input
                        type="number"
                        min="0"
                        value={form.propertyClaim}
                        onChange={(e) => updateField("propertyClaim", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="PA / TP Injury (₹)">
                      <input
                        type="number"
                        min="0"
                        value={form.injuryClaim}
                        onChange={(e) => updateField("injuryClaim", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Deductible (₹)">
                      <input
                        type="number"
                        min="0"
                        value={form.policyDeductible}
                        onChange={(e) => updateField("policyDeductible", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Annual Premium (₹)">
                      <input
                        type="number"
                        min="500"
                        value={form.policyAnnualPremium}
                        onChange={(e) => updateField("policyAnnualPremium", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="lg:col-span-6">
                    <Field label="Incident &amp; Surveyor Narrative (TF-IDF)">
                      <textarea
                        rows={3}
                        value={form.claimDescription}
                        onChange={(e) => updateField("claimDescription", e.target.value)}
                        placeholder="FIR/GD details, cashless garage quote, witness verification, or red flags..."
                        className={inputCls}
                      />
                    </Field>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 neu-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold neu-btn-primary disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Scoring with AI Model...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Score &amp; Save Claim
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: BATCH CSV UPLOAD */}
          {tab === "batch" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl neu-card-sm px-4 py-3">
                <div className="type-small text-slate-600">
                  Strictly for <strong>Indian Motor Insurance</strong> CSV files (Private Car,
                  Two-Wheeler, Commercial Vehicle, EV / Electric). Scored via{" "}
                  <code className="px-1.5 py-0.5 neu-inset-sm rounded text-[11px] font-semibold">
                    POST /predict-batch
                  </code>
                  .
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 neu-btn shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Motor Sample CSV
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) setCsvFile(dropped);
                }}
                className={`rounded-3xl p-7 sm:p-9 text-center transition-all border-2 border-dashed ${
                  dragActive
                    ? "neu-inset-lg border-brand-500"
                    : csvFile
                    ? "neu-inset border-emerald-400"
                    : "neu-inset border-slate-300/80"
                }`}
              >
                <div className="w-14 h-14 rounded-2xl neu-icon-well mx-auto flex items-center justify-center mb-3">
                  <FileSpreadsheet
                    className={`w-6 h-6 ${csvFile ? "text-emerald-600" : "text-brand-600"}`}
                  />
                </div>
                {csvFile ? (
                  <>
                    <p className="type-h3 text-slate-900 break-all">{csvFile.name}</p>
                    <p className="type-small text-slate-500 mt-1">
                      {(csvFile.size / 1024).toFixed(1)} KB · Ready for motor batch scoring
                    </p>
                    <button
                      type="button"
                      onClick={() => setCsvFile(null)}
                      className="mt-3 px-3.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 neu-btn"
                    >
                      Remove file
                    </button>
                  </>
                ) : (
                  <>
                    <p className="type-h3 text-slate-900">
                      Drag and drop your Motor Insurance CSV here
                    </p>
                    <p className="type-small text-slate-500 mt-1">
                      or browse from your device (max 10 MB)
                    </p>
                    <label className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 neu-btn cursor-pointer">
                      <UploadCloud className="w-4 h-4 text-brand-600" />
                      Choose CSV File
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        className="hidden"
                        onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleBatchUpload}
                  disabled={!csvFile || submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold neu-btn-primary disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Scoring Batch...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      Run Batch Motor Scoring
                    </>
                  )}
                </button>
              </div>

              {batchResult && (
                <div className="space-y-3.5 pt-3 border-t border-white/70">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Batch complete — {batchResult.summary?.total || 0} motor claims scored &amp; saved
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <SummaryTile label="Total Scored" value={batchResult.summary?.total ?? 0} />
                    <SummaryTile
                      label="Suspicious"
                      value={
                        batchResult.summary?.suspicious ?? batchResult.summary?.highRisk ?? 0
                      }
                      tone="rose"
                    />
                    <SummaryTile
                      label="Review"
                      value={batchResult.summary?.review ?? 0}
                      tone="amber"
                    />
                    <SummaryTile
                      label="Avg Score"
                      value={batchResult.summary?.averageScore ?? 0}
                      tone="indigo"
                    />
                  </div>

                  <div className="neu-card rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-white/80 text-slate-500 font-bold">
                          <tr>
                            <th className="px-4 py-3">Reg No / Policy</th>
                            <th className="px-4 py-3">Segment</th>
                            <th className="px-4 py-3">Amount</th>
                            <th className="px-4 py-3">Score</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">SHAP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300/35">
                          {(batchResult.claims || []).map((c) => (
                            <tr key={c._id || c.claimId} className="hover:bg-white/40">
                              <td className="px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                                {c.vehicleRegNo || c.policyNumber}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                                {c.claimCategory}
                              </td>
                              <td className="px-4 py-2.5 text-slate-800 font-semibold tabular-nums whitespace-nowrap">
                                {formatCurrency(c.totalClaimAmount)}
                              </td>
                              <td className="px-4 py-2.5">
                                <ScoreBar score={c.anomalyScore} compact />
                              </td>
                              <td className="px-4 py-2.5">
                                <StatusBadge status={c.status} />
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectedClaim(c);
                                    setTab("insights");
                                  }}
                                  className="inline-flex items-center gap-0.5 text-brand-700 font-bold hover:underline"
                                >
                                  Inspect <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SHAP INSIGHTS */}
          {tab === "insights" && (
            <ShapInsightsPanel
              claim={inspectedClaim}
              onUpdated={(updated) => {
                setInspectedClaim(updated);
                onSuccess?.(updated);
              }}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

const inputCls = "neu-input px-2.5 py-2 text-xs font-medium";

function Field({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className="block text-[10px] font-bold text-slate-600 mb-1 truncate">{label}</span>
      {children}
    </label>
  );
}

function SummaryTile({ label, value, tone = "slate" }) {
  const tones = {
    slate: "text-slate-900",
    rose: "text-rose-600",
    amber: "text-amber-600",
    indigo: "text-brand-600",
  };
  return (
    <div className="neu-card-sm rounded-2xl px-4 py-3">
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className={`type-kpi mt-0.5 ${tones[tone]}`}>{value}</div>
    </div>
  );
}
