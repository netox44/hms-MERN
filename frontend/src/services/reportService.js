import api from "./api";
export const getDashboardReport = async () =>
  (await api.get("/reports/dashboard")).data;
export const getRevenueReport = async () =>
  (await api.get("/reports/revenue")).data;
export const getOccupancyReport = async () =>
  (await api.get("/reports/occupancy")).data;
export const getDemandForecast = async (days = 30) =>
  (await api.get("/reports/demand-forecast", { params: { days } })).data;
