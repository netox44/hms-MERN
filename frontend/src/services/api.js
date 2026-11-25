import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.DEV ? "/api" : (import.meta.env.VITE_API_URL || "/api"),
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const config = error.config || {};
    const requestPath = String(config.url || "").replace(/^\/+/, "").toLowerCase();
    const isPublicAuthRequest = /^auth\/(login|register)(?:\?|$)/.test(requestPath);
    const hadBearerToken = Boolean(config.headers?.Authorization);

    
    
    if (error.response?.status === 401 && hadBearerToken && !isPublicAuthRequest) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new Event("thegrandelle:unauthorized"));
    }
    return Promise.reject(error);
  },
);

export default api;
