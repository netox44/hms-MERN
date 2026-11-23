import api from "./api";

export const getServices = async (params = {}) =>
    (await api.get("/services", { params })).data;

export const getAdminServices = async () =>
    (await api.get("/services/admin")).data;

export const createService = async (data) =>
    (await api.post("/services", data)).data;

export const updateService = async (id, data) =>
    (await api.put(`/services/${id}`, data)).data;

export const deleteService = async (id) =>
    (await api.delete(`/services/${id}`)).data;

export const createServiceRequest = async (data) =>
    (await api.post("/services/requests", data)).data;

export const getServiceRequests = async () =>
    (await api.get("/services/requests")).data;

export const updateServiceRequest = async (id, data) =>
    (await api.put(`/services/requests/${id}`, data)).data;