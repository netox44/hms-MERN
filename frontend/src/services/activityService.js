import api from "./api";

export const getActivity = async (params = {}) => (await api.get("/activity", { params })).data;
export const getTeamActivity = async (params = {}) => (await api.get("/activity/team", { params })).data;
