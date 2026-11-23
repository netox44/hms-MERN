import api from "./api";

export const getPublicPackages = async () => (await api.get("/packages")).data;
export const getAdminPackages = async () => (await api.get("/packages/admin")).data;
export const createHotelPackage = async (data) => (await api.post("/packages", data)).data;
export const updateHotelPackage = async (id, data) => (await api.put(`/packages/${id}`, data)).data;
export const archiveHotelPackage = async (id) => (await api.delete(`/packages/${id}`)).data;

export const getOfferBookingEligibility = async (offerId) => (await api.get(`/offer-bookings/eligibility/${offerId}`)).data;
export const createOfferBooking = async (data) => (await api.post("/offer-bookings", data)).data;
export const getMyOfferBookings = async () => (await api.get("/offer-bookings/mine")).data;
export const getOfferBookings = async (params = {}) => (await api.get("/offer-bookings", { params })).data;
export const updateOfferBookingStatus = async (id, data) => (await api.put(`/offer-bookings/${id}/status`, data)).data;
export const updateOfferBookingPayment = async (id, data) => (await api.put(`/offer-bookings/${id}/payment`, data)).data;
