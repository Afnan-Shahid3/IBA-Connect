import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, SESSION_EXPIRED_EVENT } from "../api";
import { isAlumni } from "./roles";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });

  async function login(email, password) {
    const data = await apiRequest("/auth/login/", {
      method: "POST",
      body: { email, password },
    });
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  }

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  }, []);

  // Keep the saved copy in step after the profile is edited.
  function updateUser(newUser) {
    localStorage.setItem("user", JSON.stringify(newUser));
    setUser(newUser);
  }

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, logout);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, logout);
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{ token, user, login, logout, updateUser, isAlumni: isAlumni(user) }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Kept next to the provider on purpose; this only affects hot reload in development.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
