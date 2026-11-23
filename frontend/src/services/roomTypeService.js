import api from "./api";

export const getRoomTypes = async () => (await api.get("/room-types")).data;
export const getAdminRoomTypes = async () => (await api.get("/room-types/admin")).data;
export const createRoomType = async (data) => (await api.post("/room-types", data)).data;
export const updateRoomType = async (id, data) => (await api.put(`/room-types/${id}`, data)).data;
export const archiveRoomType = async (id) => (await api.delete(`/room-types/${id}`)).data;
