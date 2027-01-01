import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import CursorMicrointeractions from "./components/CursorMicrointeractions";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import ClaimsPage from "./pages/ClaimsPage";
import SuspiciousClaimsPage from "./pages/SuspiciousClaimsPage";

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neu-base text-slate-600 gap-2.5 type-small font-medium">
        <div className="w-10 h-10 rounded-xl neu-card-sm flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
        </div>
        Loading workspace...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/auth?mode=login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <CursorMicrointeractions />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/claims"
          element={
            <ProtectedRoute>
              <ClaimsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/suspicious"
          element={
            <ProtectedRoute>
              <SuspiciousClaimsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
