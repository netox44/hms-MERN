import api from "./api";
export const getTasks = async () => (await api.get("/housekeeping")).data;
export const createTask = async (data) =>
  (await api.post("/housekeeping", data)).data;
export const updateTask = async (id, data) =>
  (await api.put(`/housekeeping/${id}`, data)).data;
export const deleteTask = async (id) =>
  (await api.delete(`/housekeeping/${id}`)).data;
