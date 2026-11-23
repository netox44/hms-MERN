import api from "./api";
export const getUsers = async () => (await api.get("/users")).data;
export const createUser = async (data) => (await api.post("/users", data)).data;
export const getUserById = async (id) => (await api.get(`/users/${id}`)).data;
export const updateUser = async (id, data) =>
  (await api.put(`/users/${id}`, data)).data;
export const deactivateUser = async (id) =>
  (await api.patch(`/users/${id}/deactivate`)).data;
export const activateUser = async (id) =>
  (await api.patch(`/users/${id}/activate`)).data;
export const deleteUser = async (id) => (await api.delete(`/users/${id}`)).data;

export const resetUserPassword = async (id, password) =>
  (await api.patch(`/users/${id}/password`, { password })).data;
