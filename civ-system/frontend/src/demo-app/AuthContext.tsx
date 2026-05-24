import React, { createContext, useContext, useState, useCallback } from "react";

interface AuthState {
  token: string | null;
  login: (token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState>({
  token: null,
  login: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // For developer convenience, persist token to localStorage so a page
  // refresh doesn't require signing in again. In production you'd prefer
  // httpOnly cookies or another secure storage mechanism.
  const STORAGE_KEY = "civ_token";

  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const login = useCallback((newToken: string) => {
    setToken(newToken);
    try {
      localStorage.setItem(STORAGE_KEY, newToken);
    } catch {}
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  return (
    <AuthContext.Provider value={{ token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
