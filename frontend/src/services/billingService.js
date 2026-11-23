
import api from "./api";

export const createBill = async (data) =>
    (await api.post("/billing", data)).data;

export const getBillByReservation = async (id) =>
    (await api.get(`/billing/reservation/${id}`)).data;

export const updatePayment = async (id, data) =>
    (await api.patch(`/billing/${id}/payment`, data)).data;


export const getBillingOverview = async (reservationIds = []) =>
    (await api.get("/billing/overview", { params: { reservationIds: reservationIds.join(",") } })).data;

export const deleteBill = async (id) =>
    (await api.delete(`/billing/${id}`)).data;
