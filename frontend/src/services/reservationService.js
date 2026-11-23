import api from "./api";






export const createReservation = async (data, requestKey) => {
    return (
        await api.post(
            "/reservations",
            data,
            requestKey ? {headers:{"Idempotency-Key":requestKey}} : undefined
        )
    ).data;
};






export const getMyReservations = async () => {
    return (
        await api.get(
            "/reservations/my"
        )
    ).data;
};






export const getFrontDeskReservations = async () => {
    return (
        await api.get(
            "/reservations/front-desk"
        )
    ).data;
};






export const getAllReservations = async () => {
    return (
        await api.get(
            "/reservations/all"
        )
    ).data;
};






export const getReservationById = async (id) => {
    return (
        await api.get(
            `/reservations/${id}`
        )
    ).data;
};






export const cancelReservation = async (id) => {
    return (
        await api.patch(
            `/reservations/${id}/cancel`
        )
    ).data;
};






export const deleteReservation = async (id) => {
    return (
        await api.delete(
            `/reservations/${id}`
        )
    ).data;
};





export const modifyReservation = async (id, data) => {
    return (await api.patch(`/reservations/${id}`, data)).data;
};
