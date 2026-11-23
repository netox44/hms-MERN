import api from "./api";

export const createInvoice = async (data) =>
  (await api.post("/invoices", data)).data;
export const getInvoiceById = async (id) =>
  (await api.get(`/invoices/${id}`)).data;
export const getInvoiceByBill = async (billId) =>
  (await api.get(`/invoices/bill/${billId}`)).data;
export const getInvoicesByGuest = async (id) =>
  (await api.get(`/invoices/guest/${id}`)).data;
export const getMyInvoices = async () => (await api.get("/invoices/me")).data;
export const sendInvoiceEmail = async (id) =>
  (await api.post(`/invoices/${id}/email`)).data;
