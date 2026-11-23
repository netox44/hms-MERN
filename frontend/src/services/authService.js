import api from "./api";
export const login = async (data) => (await api.post("/auth/login", data)).data;
export const register = async (data) =>
  (await api.post("/auth/register", data)).data;
export const getMe = async () => (await api.get("/auth/me")).data;
export const getGoogleConfig = async () => (await api.get("/auth/google/config")).data;
export const forgotPassword = async (data) =>
  (await api.post("/auth/forgot-password", data)).data;
export const resetPassword = async (data) =>
  (await api.post("/auth/reset-password", data)).data;
export const googleLogin = async (credential) =>
  (await api.post("/auth/google", { credential })).data;
