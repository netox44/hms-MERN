import api from "./api";

export const createContactMessage = async (data) =>
  (await api.post("/contact", data)).data;

export const getContactMessages = async () =>
  (await api.get("/contact")).data;

export const getMyContactMessages = async () =>
  (await api.get("/contact/my")).data;

export const markContactMessageRead = async (id) =>
  (await api.patch(`/contact/${id}/read`)).data;

export const deleteContactMessage = async (id) =>
  (await api.delete(`/contact/${id}`)).data;

export const replyToContactMessage = async (id, reply) =>
  (await api.post(`/contact/${id}/reply`, { reply })).data;
