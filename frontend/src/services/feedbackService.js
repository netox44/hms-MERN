
import api from "./api";






export const createFeedback = async (data) =>
    (
        await api.post(
            "/feedback",
            data
        )
    ).data;


export const getMyFeedback = async () =>
    (
        await api.get(
            "/feedback/my"
        )
    ).data;






export const getAllFeedback = async () =>
    (
        await api.get(
            "/feedback"
        )
    ).data;






export const replyToFeedback = async (
    id,
    reply
) =>
    (
        await api.put(
            `/feedback/${id}/reply`,
            {
                reply,
            }
        )
    ).data;






export const deleteFeedback = async (
    id
) =>
    (
        await api.delete(
            `/feedback/${id}`
        )
    ).data;

