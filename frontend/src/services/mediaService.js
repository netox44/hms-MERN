import api from "./api";

export const getMedia = async (category) =>
  (await api.get("/media", { params: category ? { category } : undefined })).data;

export const uploadMedia = async (formData) =>
  (await api.post("/media", formData, {timeout:120000})).data;

export const deleteMedia = async (id) => (await api.delete(`/media/${id}`)).data;
