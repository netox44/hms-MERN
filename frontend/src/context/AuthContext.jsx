import { createContext, useContext, useEffect, useRef, useState } from "react";
import { getMe } from "../services/authService";

const AuthContext = createContext(null);

const normalizeUser = (value) => {
  if (!value || typeof value !== "object") return null;
  const id = value._id || value.id;
  if (!id) return null;
  return { ...value, _id: String(id), id: String(value.id || id) };
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const authRevision = useRef(0);

  useEffect(() => {
    let alive = true;
    const handleUnauthorized = () => {
      authRevision.current += 1;
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (alive) {
        setUser(null);
        setLoading(false);
      }
    };

    window.addEventListener("thegrandelle:unauthorized", handleUnauthorized);

    const initializeAuth = async () => {
      const revisionAtStart = authRevision.current;
      const token = localStorage.getItem("token");
      if (!token) {
        localStorage.removeItem("user");
        if (alive && authRevision.current === revisionAtStart) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const response = await getMe();
        const authenticatedUser = normalizeUser(response?.user || response?.data?.user || response?.data);
        if (!authenticatedUser) throw new Error("The account response was incomplete.");
        if (!alive || authRevision.current !== revisionAtStart) return;
        setUser(authenticatedUser);
        localStorage.setItem("user", JSON.stringify(authenticatedUser));
      } catch (error) {
        if (alive && authRevision.current === revisionAtStart) {
          const status = error?.response?.status;
          if (status === 401 || status === 403) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            setUser(null);
          } else {
            
            
            try {
              const cached = normalizeUser(JSON.parse(localStorage.getItem("user") || "null"));
              setUser(cached);
            } catch {
              setUser(null);
            }
          }
        }
      } finally {
        if (alive && authRevision.current === revisionAtStart) setLoading(false);
      }
    };

    initializeAuth();
    return () => {
      alive = false;
      window.removeEventListener("thegrandelle:unauthorized", handleUnauthorized);
    };
  }, []);

  const signIn = (payload) => {
    const token = payload?.token;
    const authenticatedUser = normalizeUser(payload?.user);
    if (!token || !authenticatedUser) {
      console.error("Invalid login response: token or user is missing.");
      return false;
    }

    authRevision.current += 1;
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(authenticatedUser));
    setUser(authenticatedUser);
    setLoading(false);
    return true;
  };

  const signOut = () => {
    authRevision.current += 1;
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
