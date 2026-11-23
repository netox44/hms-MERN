import api from "./api";
export const getRequests = async () => (await api.get("/maintenance")).data;
export const createRequest = async (data) =>
  (await api.post("/maintenance", data)).data;
export const updateRequest = async (id, data) =>
  (await api.put(`/maintenance/${id}`, data)).data;
