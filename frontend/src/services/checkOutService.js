import api from "./api";
export const createCheckOut = async (data) =>
  (await api.post("/check-out", data)).data;
export const getCheckOutByReservation = async (id) =>
  (await api.get(`/check-out/reservation/${id}`)).data;
