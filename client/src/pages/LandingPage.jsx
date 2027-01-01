import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  ArrowRight,
  BrainCircuit,
  Activity,
  FileSpreadsheet,
  Sparkles,
  Lock,
  Gauge,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-neu-base text-slate-900 overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto neu-card rounded-2xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-700 flex items-center justify-center shadow-neu-primary shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-slate-900 block leading-none truncate">
                ClaimGuard AI
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-brand-600 hidden sm:block mt-0.5">
                India Motor
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-2">
            {[
              { href: "#pipeline", label: "Architecture" },
              { href: "#features", label: "Capabilities" },
              { href: "#metrics", label: "Benchmarks" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 neu-btn"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/auth?mode=login"
              className="text-xs font-bold text-slate-700 px-3 sm:px-4 py-2.5 rounded-xl neu-btn"
            >
              Sign in
            </Link>
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-bold neu-btn-primary"
            >
              <span className="hidden sm:inline">Get Started</span>
              <span className="sm:hidden">Start</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative neu-dot-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-20 lg:pb-24 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 animate-neu-rise min-w-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full neu-pill text-brand-700 type-micro max-w-full">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">Indian Motor Insurance · Hybrid AE-LSTM · SHAP</span>
            </div>

            <h1 className="type-display text-slate-900">
              Catch fraudulent motor claims{" "}
              <span className="bg-gradient-to-r from-brand-600 via-indigo-500 to-emerald-600 bg-clip-text text-transparent">
                before payout.
              </span>
            </h1>

            <p className="type-body text-slate-600 max-w-2xl">
              Built exclusively for Indian motor insurers — covering Private Cars, Two-Wheelers,
              Commercial Vehicles, and EVs. Analyze Own Damage, Third-Party, IDV ratios, FIR/GD
              signals, and surveyor narratives in INR (₹) with transparent SHAP drivers.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold neu-btn-primary"
              >
                Launch Fraud Console
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/auth?mode=login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold text-slate-700 neu-btn"
              >
                Sign in to Demo
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2 type-small text-slate-600 font-medium">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Single &amp; Batch CSV scoring
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> MongoDB analytics
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Explainable SHAP drivers
              </span>
            </div>
          </div>

          {/* Live Soft-UI Telemetry Card */}
          <div className="lg:col-span-5 min-w-0">
            <div className="neu-card-lg neu-spotlight rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="type-micro text-slate-500">Live Motor Claim Preview</div>
                  <div className="type-h3 text-slate-900 mt-1 truncate">
                    DL-08-CK-9021 · Vehicle Theft
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold text-rose-700 neu-pill shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500" /> Suspicious
                </span>
              </div>

              <div className="neu-inset rounded-2xl p-4">
                <div className="flex items-end justify-between gap-2 mb-2.5">
                  <span className="type-small font-semibold text-slate-600">Anomaly Score</span>
                  <span className="type-kpi text-rose-600 leading-none">
                    90.7<span className="text-xs text-slate-500 font-bold"> / 100</span>
                  </span>
                </div>
                <div className="h-3 rounded-full neu-inset-sm p-[2px] overflow-hidden">
                  <div
                    className="h-full w-[91%] rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-rose-600"
                    style={{ boxShadow: "0 0 10px rgba(239, 68, 68, 0.45)" }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-semibold text-slate-500 mt-2">
                  <span>Approved &lt;40</span>
                  <span>Review 40–69</span>
                  <span>Suspicious ≥70</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="type-micro text-slate-500">Top SHAP Explanations</div>
                {[
                  { label: "Total Claim Amount (₹8,45,000)", val: "+28.4%", w: "92%" },
                  { label: "No FIR / GD Entry Filed", val: "+19.2%", w: "68%" },
                  { label: "Late-Night Incident (02:00)", val: "+15.6%", w: "56%" },
                  { label: "Zero Independent Witnesses", val: "+13.8%", w: "48%" },
                ].map((r) => (
                  <div key={r.label} className="space-y-1.5">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700 truncate">{r.label}</span>
                      <span className="font-extrabold text-rose-600 tabular-nums shrink-0">
                        {r.val}
                      </span>
                    </div>
                    <div className="h-2 rounded-full neu-inset-sm p-[1.5px] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500"
                        style={{ width: r.w }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section id="metrics" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {[
            { value: "AE-LSTM", label: "Hybrid Neural Model" },
            { value: "57", label: "Scaled + TF-IDF Features" },
            { value: "₹ INR", label: "Indian Motor Specs" },
            { value: "0.99 F1", label: "Validation Benchmark" },
          ].map((stat) => (
            <div key={stat.label} className="neu-card neu-spotlight rounded-2xl p-4 sm:p-6">
              <div className="type-kpi text-slate-900">{stat.value}</div>
              <div className="type-small text-slate-500 font-medium mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture Pipeline */}
      <section id="pipeline" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-2xl mb-8 sm:mb-12">
          <div className="type-micro text-brand-600 mb-2">3-Tier Architecture</div>
          <h2 className="type-h1 text-slate-900">Built for transparent, real-time fraud defense</h2>
          <p className="type-body text-slate-600 mt-3">
            Every motor claim travels through a disciplined Python ML pipeline, persists in MongoDB
            with SHAP audit trails, and renders inside a responsive investigator console.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5 sm:gap-6">
          {[
            {
              step: "01",
              icon: BrainCircuit,
              title: "Hybrid Autoencoder-LSTM",
              desc: "Cleans numeric claim metrics with Min-Max scaling, vectorizes FIR/surveyor narratives via TF-IDF, and scores reconstruction error against a dynamic threshold.",
            },
            {
              step: "02",
              icon: Activity,
              title: "Express + MongoDB API",
              desc: "JWT-authenticated Node.js API calls Flask /predict on submission, persists Anomaly Scores & SHAP arrays, and runs aggregation pipelines for live analytics.",
            },
            {
              step: "03",
              icon: Gauge,
              title: "Investigator Dashboard",
              desc: "Review soft-UI score bars, stacked risk bar & donut charts, filterable claim queues, CSV exports, and interactive SHAP driver modals.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="neu-card neu-spotlight rounded-3xl p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-2xl neu-icon-well flex items-center justify-center text-brand-600">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="type-micro text-slate-400">{item.step}</span>
                </div>
                <h3 className="type-h3 text-slate-900 mb-2">{item.title}</h3>
                <p className="type-small text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {[
            {
              icon: Sparkles,
              title: "Plain-English SHAP Reasons",
              text: "No black-box rejections. See the exact claim factors pushing anomaly risk up or down.",
            },
            {
              icon: FileSpreadsheet,
              title: "Batch CSV Scoring",
              text: "Drag-and-drop motor claim CSVs through /predict-batch with instant triage summaries.",
            },
            {
              icon: Lock,
              title: "JWT + bcrypt Security",
              text: "Protected endpoints, hashed credentials, and full investigator case status notes in MongoDB.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="neu-card neu-spotlight rounded-2xl p-5 flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-2xl neu-icon-well flex items-center justify-center text-emerald-600 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="type-h3 text-slate-900">{feat.title}</h4>
                  <p className="type-small text-slate-600 mt-1 leading-relaxed">{feat.text}</p>
                </div>
              </div>
            );
          })}
        </div>

        <footer className="mt-14 sm:mt-20 pt-6 border-t border-slate-300/60 flex flex-col sm:flex-row items-center justify-between gap-4 type-small text-slate-500 text-center sm:text-left">
          <span>© 2026 ClaimGuard AI. Indian Motor Insurance Fraud Detection Platform.</span>
          <div className="flex items-center gap-5 font-semibold">
            <Link to="/auth?mode=login" className="hover:text-brand-600 transition-colors">
              Sign In
            </Link>
            <Link to="/auth?mode=register" className="hover:text-brand-600 transition-colors">
              Create Account
            </Link>
          </div>
        </footer>
      </section>
    </div>
  );
}
