
import api from "./api";




export const getMyNotifications = async () => {
    const response = await api.get("/notifications/my");
    return response.data;
};





export const markAsRead = async (id) => {
    const response = await api.patch(
        `/notifications/${id}/read`
    );

    return response.data;
};





export const markAllAsRead = async () => {
    const response = await api.patch(
        "/notifications/read-all"
    );

    return response.data;
};





export const deleteNotification = async (id) => {
    const response = await api.delete(
        `/notifications/${id}`
    );

    return response.data;
};





export const createNotification = async (data) => {
    const response = await api.post(
        "/notifications",
        data
    );

    return response.data;
};

