import api from "./api";

export const createCheckIn = async (data) => {
    return (await api.post("/check-in", data)).data;
};

export const getCheckInByReservation = async (reservationId) => {
    return (
        await api.get(`/check-in/reservation/${reservationId}`)
    ).data;
};