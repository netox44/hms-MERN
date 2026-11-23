import api from "./api";

export const getPublicRooms = async () => (await api.get("/rooms")).data;
export const getRooms = async () => (await api.get("/rooms/admin")).data;
export const getAvailableRooms = async (params = {}) =>
  (await api.get("/rooms/available", { params })).data;
export const getRoomById = async (id) => (await api.get(`/rooms/${id}`)).data;


export const createRoom = async (data) => (await api.post("/rooms", data)).data;
export const updateRoom = async (id, data) => (await api.put(`/rooms/${id}`, data)).data;
export const deleteRoom = async (id) => (await api.delete(`/rooms/${id}`)).data;
