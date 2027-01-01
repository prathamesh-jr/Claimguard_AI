import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  LayoutDashboard,
  FileSearch,
  ShieldAlert,
  Plus,
  LogOut,
  Menu,
  X,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function AppLayout({ title, subtitle, onOpenNewClaim, onOpenBatchUpload, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/claims", label: "Claims Table", icon: FileSearch },
    { to: "/suspicious", label: "Suspicious & SHAP", icon: ShieldAlert },
  ];

  const initials = (user?.name || "A")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-neu-base flex overflow-x-clip">
      {/* Mobile drawer backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px] z-30 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Neumorphic Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-0 lg:h-screen inset-y-0 left-0 z-40 w-72 max-w-[85vw] lg:w-64 bg-neu-base flex flex-col p-4 transform transition-transform duration-300 ease-spring ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex-1 neu-card-lg rounded-3xl flex flex-col overflow-hidden">
          {/* Brand */}
          <div className="px-5 py-5 flex items-center justify-between border-b border-white/60">
            <NavLink to="/" className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-700 flex items-center justify-center shadow-neu-primary shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold text-slate-900 tracking-tight leading-none truncate">
                  ClaimGuard AI
                </div>
                <div className="text-[10px] font-bold text-brand-600 mt-1 uppercase tracking-widest">
                  India Motor SIU
                </div>
              </div>
            </NavLink>
            <button
              className="lg:hidden w-9 h-9 rounded-xl neu-btn flex items-center justify-center text-slate-600"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-3.5 py-5 space-y-2 overflow-y-auto">
            <div className="px-3 mb-2 type-micro text-slate-500">Workspace</div>
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? "neu-btn-primary"
                      : "text-slate-600 hover:text-slate-900 neu-btn"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}

            <div className="pt-5 space-y-2">
              <div className="px-3 mb-2 type-micro text-slate-500">Quick Actions</div>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenNewClaim?.();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold text-slate-700 neu-btn"
              >
                <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                </span>
                <span className="truncate">Score New Claim</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenBatchUpload?.();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold text-slate-700 neu-btn"
              >
                <span className="w-6 h-6 rounded-lg bg-brand-500/15 text-brand-600 flex items-center justify-center shrink-0">
                  <UploadCloud className="w-3.5 h-3.5" />
                </span>
                <span className="truncate">Batch CSV Upload</span>
              </button>
            </div>
          </nav>

          {/* User Footer */}
          <div className="p-4 border-t border-white/60 space-y-3">
            <div className="flex items-center gap-3 neu-inset-sm rounded-2xl p-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-700 text-white flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {user?.name || "Analyst"}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {user?.organization || "India Motor SIU"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 neu-btn"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6 lg:px-8 lg:pt-4">
          <div className="neu-card rounded-2xl px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                className="lg:hidden w-10 h-10 rounded-xl neu-btn flex items-center justify-center text-slate-700 shrink-0"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="type-h3 text-slate-900 truncate">{title}</h1>
                {subtitle && (
                  <p className="type-small text-slate-500 truncate hidden sm:block mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenBatchUpload}
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 neu-btn"
              >
                <UploadCloud className="w-3.5 h-3.5 text-brand-600" />
                Batch CSV
              </button>
              <button
                type="button"
                onClick={onOpenNewClaim}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-bold neu-btn-primary"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">New Claim</span>
                <span className="xs:hidden">New</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pb-10 max-w-[1440px] w-full mx-auto animate-neu-rise">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-2.5 pt-2 pb-safe bg-neu-base/85 backdrop-blur-md border-t border-white/70"
      >
        <div className="neu-card rounded-2xl grid grid-cols-5 gap-1 p-1.5">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                isActive ? "neu-inset-sm text-brand-600" : "text-slate-600"
              }`
            }
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Home</span>
          </NavLink>
          <NavLink
            to="/claims"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                isActive ? "neu-inset-sm text-brand-600" : "text-slate-600"
              }`
            }
          >
            <FileSearch className="w-4 h-4" />
            <span>Claims</span>
          </NavLink>
          <NavLink
            to="/suspicious"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                isActive ? "neu-inset-sm text-rose-600" : "text-slate-600"
              }`
            }
          >
            <ShieldAlert className="w-4 h-4" />
            <span>SHAP</span>
          </NavLink>
          <button
            type="button"
            onClick={onOpenNewClaim}
            className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[10px] font-bold text-white bg-gradient-to-br from-brand-500 to-indigo-700 shadow-sm active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={onOpenBatchUpload}
            className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[10px] font-bold text-slate-600 active:scale-95 transition-transform"
          >
            <UploadCloud className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
