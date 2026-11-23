import api from "./api";
export const createGuestProfile = async (data) =>
  (await api.post("/guests", data)).data;
export const getMyGuestProfile = async () => (await api.get("/guests/me")).data;
export const updateMyGuestProfile = async (data) =>
  (await api.put("/guests/me", data)).data;
