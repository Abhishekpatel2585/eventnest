import { createContext, useCallback, useContext, useEffect, useState } from "react";
import apiClient, { setAuthFailureHandler } from "../api/client";

const AuthContext = createContext(null);

const TOKEN_KEY = "eventnest_token";
const REFRESH_KEY = "eventnest_refresh";
const USER_KEY = "eventnest_user";

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => readStoredUser());
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSession = useCallback((expired = false) => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setSessionExpired(expired);
  }, []);

  useEffect(() => {
    setAuthFailureHandler(() => clearSession(true));
    return () => setAuthFailureHandler(null);
  }, [clearSession]);

  const persistSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.access);
    if (data.refresh) {
      localStorage.setItem(REFRESH_KEY, data.refresh);
    }
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.access);
    setUser(data.user);
    setSessionExpired(false);
  };

  const login = async (credentials) => {
    const { data } = await apiClient.post("/api/auth/login", credentials);
    persistSession(data);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await apiClient.post("/api/auth/register", payload);
    persistSession(data);
    return data.user;
  };

  const logout = () => clearSession(false);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === "admin",
        sessionExpired,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
