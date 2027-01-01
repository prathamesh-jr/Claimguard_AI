import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("claimguard_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem("claimguard_token"));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("claimguard_token")));

  useEffect(() => {
    const handleUnauth = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener("claimguard:unauthorized", handleUnauth);
    return () => window.removeEventListener("claimguard:unauthorized", handleUnauth);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let mounted = true;
    api
      .get("/auth/me")
      .then((res) => {
        if (!mounted) return;
        setUser(res.data.user);
        localStorage.setItem("claimguard_user", JSON.stringify(res.data.user));
      })
      .catch(() => {
        if (!mounted) return;
        localStorage.removeItem("claimguard_token");
        localStorage.removeItem("claimguard_user");
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token]);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("claimguard_token", data.token);
    localStorage.setItem("claimguard_user", JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem("claimguard_token", data.token);
    localStorage.setItem("claimguard_user", JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("claimguard_token");
    localStorage.removeItem("claimguard_user");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: Boolean(user && token), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
