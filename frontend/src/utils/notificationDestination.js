export const getNotificationDestination = (role, notification) => {
  const currentRole = String(role || "").toLowerCase();
  const type = String(notification?.type || "system").toLowerCase();
  const title = String(notification?.title || "").toLowerCase();
  const message = String(notification?.message || "").toLowerCase();

  
  
  
  if (type === "system") {
    if (/contact message|replied to your message|contact conversation/.test(`${title} ${message}`)) {
      if (currentRole === "guest" || currentRole === "admin") return "/dashboard/contact-messages";
    }
    if (/replied to your feedback|feedback reply/.test(`${title} ${message}`)) {
      return "/dashboard/feedback";
    }
    return "/dashboard/notifications";
  }

  if (type === "booking") {
    if (/stay enquiry|enquiry/.test(`${title} ${message}`)) {
      return currentRole === "guest" ? "/dashboard/notifications" : "/dashboard/enquiries";
    }
    return "/dashboard/reservations";
  }

  if (type === "service") {
    const isFacilityBooking = /facility booking|booking (request|confirmed|update|completed)/.test(`${title} ${message}`);
    if (isFacilityBooking) {
      return currentRole === "guest" ? "/dashboard/service-bookings" : "/dashboard/facility-reservations";
    }
    return currentRole === "guest" ? "/dashboard/services" : "/dashboard/service-requests";
  }

  const destinations = {
    "check-in": currentRole === "guest" ? "/dashboard/reservations" : "/dashboard/check-in",
    "check-out": currentRole === "guest" ? "/dashboard/reservations" : "/dashboard/check-out",
    payment: currentRole === "guest" ? "/dashboard/invoices" : "/dashboard/billing",
    maintenance: currentRole === "housekeeping"
      ? "/dashboard/housekeeping-tasks"
      : ["admin", "manager"].includes(currentRole)
        ? "/dashboard/maintenance"
        : "/dashboard/notifications",
    housekeeping: "/dashboard/housekeeping-tasks",
  };

  return destinations[type] || "/dashboard/notifications";
};
