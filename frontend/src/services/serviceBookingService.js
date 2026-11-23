import api from "./api";

export const getServiceBookingEligibility = async () =>
  (await api.get("/service-bookings/eligibility")).data;

export const createServiceBooking = async (data) =>
  (await api.post("/service-bookings", data)).data;

export const getMyServiceBookings = async () =>
  (await api.get("/service-bookings/mine")).data;

export const getServiceBookings = async (params = {}) =>
  (await api.get("/service-bookings", { params })).data;

export const updateServiceBookingStatus = async (id, data) =>
  (await api.put(`/service-bookings/${id}/status`, data)).data;

export const cancelServiceBooking = async (id) =>
  (await api.put(`/service-bookings/${id}/cancel`)).data;
