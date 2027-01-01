import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  Mail,
  Lock,
  User,
  Building2,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [organization, setOrganization] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login, register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate("/dashboard", { replace: true });
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({ name, organization, email, password });
      }
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.error || "Authentication failed. Verify backend server is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setMode("login");
    setEmail("analyst@claimguard.ai");
    setPassword("ClaimGuard@2026");
    setError("");
  };

  return (
    <div className="min-h-screen bg-neu-base grid lg:grid-cols-12 neu-dot-grid overflow-x-clip">
      {/* Left Soft-UI Info Panel */}
      <div className="hidden lg:flex lg:col-span-5 p-10 xl:p-14 flex-col justify-between">
        <Link to="/" className="flex items-center gap-3 w-fit">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-700 flex items-center justify-center shadow-neu-primary">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 block leading-none">
              ClaimGuard AI
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-brand-600">
              India Motor SIU
            </span>
          </div>
        </Link>

        <div className="neu-card-lg neu-spotlight rounded-3xl p-8 space-y-6">
          <h2 className="type-h1 text-slate-900">
            Explainable fraud defense built for Indian motor SIU teams.
          </h2>
          <p className="type-body text-slate-600">
            Score Private Car, Two-Wheeler, Commercial, and EV claims in ₹ (INR) with our Hybrid
            Autoencoder-LSTM model, track IDV &amp; FIR risk flags, and act on SHAP attributions.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="neu-inset rounded-2xl p-4">
              <div className="type-h2 text-emerald-600">AE-LSTM</div>
              <div className="type-small text-slate-600 font-medium mt-0.5">
                Dynamic Thresholding
              </div>
            </div>
            <div className="neu-inset rounded-2xl p-4">
              <div className="type-h2 text-brand-600">SHAP</div>
              <div className="type-small text-slate-600 font-medium mt-0.5">
                Claim Explainability
              </div>
            </div>
          </div>
        </div>

        <p className="type-small text-slate-500 font-medium">
          Secured with JWT authentication and bcrypt password hashing.
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="w-full max-w-md space-y-6 animate-neu-rise">
          <div className="lg:hidden flex items-center justify-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-700 flex items-center justify-center shadow-neu-primary">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold text-slate-900 block leading-none">
                ClaimGuard AI
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-brand-600">
                India Motor
              </span>
            </div>
          </div>

          <div className="neu-card-lg rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="type-h1 text-slate-900">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="type-small text-slate-500 mt-1">
                {mode === "login"
                  ? "Sign in to access your motor fraud analytics console."
                  : "Start scoring Indian motor claims with AI anomaly detection."}
              </p>
            </div>

            {/* Soft Recessed Mode Toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl neu-inset-sm">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                  mode === "login"
                    ? "neu-card-sm text-brand-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                  mode === "register"
                    ? "neu-card-sm text-brand-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-2xl neu-inset-sm px-4 py-3 text-xs font-medium text-rose-700 border border-rose-200/70">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <AuthInput
                    label="Full Name"
                    icon={User}
                    type="text"
                    required
                    placeholder="Arjun Mehta"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <AuthInput
                    label="Organization / SIU Team"
                    icon={Building2}
                    type="text"
                    placeholder="Bharat Motor Insurance SIU"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </>
              )}

              <AuthInput
                label="Email Address"
                icon={Mail}
                type="email"
                required
                placeholder="analyst@claimguard.ai"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <AuthInput
                label="Password"
                icon={Lock}
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold neu-btn-primary disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {mode === "login" ? "Signing in..." : "Creating account..."}
                  </>
                ) : (
                  <>
                    {mode === "login" ? "Sign In" : "Create Account"}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Demo Account Helper */}
            <div className="pt-4 border-t border-white/70 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-600">
                Demo: <span className="font-bold text-slate-800">analyst@claimguard.ai</span>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-brand-700 neu-btn"
              >
                Autofill Demo
              </button>
            </div>
          </div>

          <div className="text-center">
            <Link
              to="/"
              className="type-small font-semibold text-slate-600 hover:text-brand-600 transition-colors"
            >
              ← Back to ClaimGuard AI home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function AuthInput({ label, icon: Icon, ...props }) {
  return (
    <label className="block">
      <span className="block type-small font-bold text-slate-700 mb-1.5">{label}</span>
      <div className="relative">
        <Icon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input {...props} className="neu-input pl-10 pr-3.5 py-3 text-sm" />
      </div>
    </label>
  );
}
