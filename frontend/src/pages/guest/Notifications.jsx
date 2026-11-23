import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getNotificationDestination } from "../../utils/notificationDestination";
import { useEffect, useState } from "react";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

import {
    getMyNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification
} from "../../services/notificationService";

import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import { date } from "../../utils/helpers";






export default function Notifications() {

    const navigate = useNavigate();
    const { user } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setErrorState] = useState("");
    const [actionLoading, setActionLoading] = useState(false);


    
    
    

    const load = async () => {
        try {
            setLoading(true);
            notifyError(setErrorState, "");

            const response = await getMyNotifications();

            const notifications =
                response?.notifications ||
                response?.data?.notifications ||
                [];

            setItems(Array.isArray(notifications) ? notifications : []);

        } catch (err) {

            console.error("Notifications loading error:", err);

            notifyError(setErrorState, 
                err?.response?.data?.message ||
                "Failed to load notifications."
            );

            setItems([]);

        } finally {
            setLoading(false);
        }
    };


    
    
    

    useEffect(() => {
        load();
    }, []);


    
    
    

    const handleMarkRead = async (id) => {

        try {

            setActionLoading(true);

            await markAsRead(id);

            setItems((previous) =>
                previous.map((notification) =>
                    notification._id === id
                        ? {
                            ...notification,
                            isRead: true
                        }
                        : notification
                )
            );

        } catch (err) {

            console.error("Mark read error:", err);

        } finally {

            setActionLoading(false);

        }
    };


    
    
    

    const handleMarkAllRead = async () => {

        try {

            setActionLoading(true);

            await markAllAsRead();

            setItems((previous) =>
                previous.map((notification) => ({
                    ...notification,
                    isRead: true
                }))
            );

        } catch (err) {

            console.error("Mark all read error:", err);

        } finally {

            setActionLoading(false);

        }
    };


    
    
    

    const handleDelete = async (id) => {

        try {

            setActionLoading(true);

            await deleteNotification(id);

            setItems((previous) =>
                previous.filter(
                    (notification) =>
                        notification._id !== id
                )
            );

        } catch (err) {

            console.error("Delete notification error:", err);

        } finally {

            setActionLoading(false);

        }
    };


    
    
    

    const unreadCount = items.filter(
        (notification) => !notification.isRead
    ).length;


    
    
    

    return (
        <>

            <PageHeader
                eyebrow="Notifications"
                title="Notifications"
                text="Important updates, assignments and status changes from The Grandelle."
                action={
                    unreadCount > 0 ? (
                        <button
                            type="button"
                            className="btn btn-outline"
                            onClick={handleMarkAllRead}
                            disabled={actionLoading}
                        >
                            {actionLoading
                                ? "Updating..."
                                : "Mark all read"}
                        </button>
                    ) : null
                }
            />


            

            {loading && <Loader />}


            

            {!loading && error && (
                <div className="notice error">
                    {error}
                </div>
            )}


            

            {!loading && !error && items.length > 0 && (
                <div className="notification-summary">

                    <strong>
                        {items.length}
                    </strong>

                    {" "}
                    notification
                    {items.length !== 1 ? "s" : ""}

                    {unreadCount > 0 && (
                        <span>
                            {" • "}
                            {unreadCount} unread
                        </span>
                    )}

                </div>
            )}


            

            {!loading &&
                !error &&
                items.length === 0 && (

                    <EmptyState
                        title="You're all caught up"
                        text="Replies from The Grandelle and other important updates will appear here."
                    />

                )}


            

            {!loading &&
                !error &&
                items.length > 0 && (

                    <div className="notification-list">

                        {items.map((notification) => (

                            <article
                                key={notification._id}
                                className={`notification ${
                                    notification.isRead
                                        ? "read"
                                        : "unread"
                                }`}
                            >

                                

                                <div className="notification-content">

                                    <span className="eyebrow">
                                        {notification.type || "system"}
                                    </span>

                                    <h3>
                                        {notification.title}
                                    </h3>

                                    <p>
                                        {notification.message}
                                    </p>

                                    <small>
                                        {notification.type || "system"} {notification.createdAt ? `• ${date(notification.createdAt)}` : ""}
                                    </small>

                                </div>


                                

                                <div className="notification-actions">

                                    <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        disabled={actionLoading}
                                        onClick={async () => {
                                            if (!notification.isRead) await handleMarkRead(notification._id);
                                            navigate(getNotificationDestination(user?.role, notification));
                                        }}
                                    >
                                        View details
                                    </button>

                                    {!notification.isRead && (

                                        <button
                                            type="button"
                                            className="btn btn-outline btn-sm"
                                            disabled={actionLoading}
                                            onClick={() =>
                                                handleMarkRead(
                                                    notification._id
                                                )
                                            }
                                        >
                                            Mark read
                                        </button>

                                    )}


                                    <button
                                        type="button"
                                        className="btn btn-outline danger-btn btn-sm"
                                        disabled={actionLoading}
                                        onClick={() =>
                                            handleDelete(
                                                notification._id
                                            )
                                        }
                                    >
                                        Delete
                                    </button>

                                </div>

                            </article>

                        ))}

                    </div>

                )}

        </>
    );
}
