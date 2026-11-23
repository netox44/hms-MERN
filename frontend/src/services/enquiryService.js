import api from "./api";

export const createEnquiry = async (data) => (await api.post("/enquiries", data)).data;

export const getEnquiries = async (params = {}) => (await api.get("/enquiries", { params })).data;
export const updateEnquiry = async (id, payload) =>
  (await api.patch(`/enquiries/${id}`, typeof payload === "string" ? { status: payload } : payload)).data;
export const deleteEnquiry = async (id) => (await api.delete(`/enquiries/${id}`)).data;
export const restoreEnquiry = async (id) => (await api.patch(`/enquiries/${id}/restore`)).data;
