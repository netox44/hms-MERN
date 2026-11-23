import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BedDouble,
  Bell,
  Building2,
  CalendarDays,
  CalendarCheck2,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Globe2,
  Image,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  ReceiptText,
  Settings,
  Sparkles,
  Tags,
  UserRound,
  Users,
  WalletCards,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
} from "../../services/notificationService";
import { getNotificationDestination } from "../../utils/notificationDestination";



const maps = {
  guest: [
    ["/dashboard", "Overview"],
    ["/dashboard/reservations", "Reservations"],
    ["/dashboard/services", "Services"],
    ["/dashboard/service-bookings", "My Experiences"],
    ["/dashboard/offer-reservations", "Offer Reservations"],
    ["/dashboard/feedback", "Feedback"],
    ["/dashboard/invoices", "Invoices"],
    ["/dashboard/notifications", "Notifications"],
    ["/dashboard/contact-messages", "My Messages"],
    ["/dashboard/profile", "Profile"],
  ],
  admin: [
    ["/dashboard", "Overview"],
    {
      group: "Reservations",
      items: [
        ["/dashboard/reservations", "Room Reservations"],
        ["/dashboard/facility-reservations", "Facility Bookings"],
        ["/dashboard/offer-bookings", "Offer Reservations"],
      ],
    },
    {
      group: "Front Desk",
      items: [
        ["/dashboard/check-in", "Guest Check-in"],
        ["/dashboard/check-out", "Guest Check-out"],
        ["/dashboard/billing", "Billing & Payments"],
      ],
    },
    {
      group: "User Management",
      items: [
        ["/dashboard/users", "Users & Accounts"],
        ["/dashboard/activity", "Staff & Guest Activity"],
        ["/dashboard/enquiries", "Stay Enquiries"],
        ["/dashboard/service-requests", "Guest Service Requests"],
        ["/dashboard/feedback", "Guest Feedback"],
        ["/dashboard/contact-messages", "Contact Messages"],
      ],
    },
    {
      group: "Operations",
      items: [
        ["/dashboard/rooms", "Room Inventory"],
        ["/dashboard/room-types", "Room Categories"],
        ["/dashboard/housekeeping", "Housekeeping"],
        ["/dashboard/housekeeping-tasks", "Housekeeping Tasks"],
        ["/dashboard/maintenance", "Maintenance"],
        ["/dashboard/packages", "Packages & Offers"],
        ["/dashboard/service-catalogue", "Dining & Experiences"],
      ],
    },
    {
      group: "Website Management",
      items: [
        ["/dashboard/website", "Website Content & Gallery"],
        ["/dashboard/media", "Media Library"],
        ["/dashboard/reports", "Reports & Analytics"],
      ],
    },
    ["/dashboard/notifications", "Notifications"],
  ],
  manager: [
    ["/dashboard", "Overview"],
    ["/dashboard/team-activity", "Team Activity"],
    ["/dashboard/rooms", "Room Inventory"],
    ["/dashboard/room-types", "Room Categories"],
    {
      group: "Reservations",
      items: [
        ["/dashboard/reservations", "Room Reservations"],
        ["/dashboard/facility-reservations", "Facility Bookings"],
        ["/dashboard/offer-bookings", "Offer Reservations"],
      ],
    },
    {
      group: "Front Desk",
      items: [
        ["/dashboard/check-in", "Guest Check-in"],
        ["/dashboard/check-out", "Guest Check-out"],
        ["/dashboard/billing", "Billing & Payments"],
      ],
    },
    {
      group: "User Management",
      items: [
        ["/dashboard/enquiries", "Stay Enquiries"],
        ["/dashboard/service-requests", "Guest Service Requests"],
        ["/dashboard/feedback", "Guest Feedback"],
      ],
    },
    {
      group: "Operations",
      items: [
        ["/dashboard/housekeeping", "Housekeeping"],
        ["/dashboard/housekeeping-tasks", "Housekeeping Tasks"],
        ["/dashboard/maintenance", "Maintenance"],
        ["/dashboard/packages", "Packages & Offers"],
      ],
    },
    ["/dashboard/reports", "Reports & Analytics"],
    ["/dashboard/notifications", "Notifications"],
  ],
  receptionist: [
    ["/dashboard", "Overview"],
    ["/dashboard/team-activity", "Team Activity"],
    {
      group: "Front Desk",
      items: [
        ["/dashboard/check-in", "Check-in"],
        ["/dashboard/check-out", "Check-out"],
        ["/dashboard/billing", "Billing"],
      ],
    },
    {
      group: "Reservations",
      items: [
        ["/dashboard/reservations", "Room Reservations"],
        ["/dashboard/facility-reservations", "Facility Bookings"],
      ],
    },
    ["/dashboard/services", "Services"],
    ["/dashboard/enquiries", "Stay Enquiries"],
    ["/dashboard/service-requests", "Service Requests"],
    ["/dashboard/notifications", "Notifications"],
  ],
  housekeeping: [
    ["/dashboard", "Overview"],
    ["/dashboard/housekeeping-tasks", "Team Tasks"],
    ["/dashboard/team-activity", "Team Activity"],
    ["/dashboard/notifications", "Notifications"],
  ],
};

const typeLabel = (type) =>
  ({
    housekeeping: "Housekeeping",
    maintenance: "Maintenance",
    service: "Service",
    booking: "Booking",
    "check-in": "Check-in",
    "check-out": "Check-out",
    payment: "Payment",
    system: "System",
  })[type] || "Notification";

const linkIcons = {
  "/dashboard": LayoutDashboard,
  "/dashboard/reservations": CalendarDays,
  "/dashboard/enquiries": MessageSquare,
  "/dashboard/services": Building2,
  "/dashboard/feedback": MessageSquare,
  "/dashboard/invoices": ReceiptText,
  "/dashboard/notifications": Bell,
  "/dashboard/profile": UserRound,
  "/dashboard/check-in": LogIn,
  "/dashboard/check-out": LogOut,
  "/dashboard/billing": WalletCards,
  "/dashboard/users": Users,
  "/dashboard/activity": Activity,
  "/dashboard/team-activity": Activity,
  "/dashboard/service-requests": ClipboardCheck,
  "/dashboard/service-bookings": CalendarCheck2,
  "/dashboard/offer-reservations": CalendarCheck2,
  "/dashboard/offer-bookings": CalendarCheck2,
  "/dashboard/facility-reservations": CalendarCheck2,
  "/dashboard/contact-messages": Mail,
  "/dashboard/rooms": BedDouble,
  "/dashboard/room-types": Tags,
  "/dashboard/housekeeping": Sparkles,
  "/dashboard/housekeeping-tasks": ListChecks,
  "/dashboard/maintenance": Wrench,
  "/dashboard/website": Globe2,
  "/dashboard/media": Image,
  "/dashboard/packages": Package,
  "/dashboard/service-catalogue": Settings,
  "/dashboard/reports": BarChart3,
};

const groupIcons = {
  Reservations: CalendarCheck2,
  "Front Desk": CalendarDays,
  "User Management": Users,
  Operations: Wrench,
  "Website Management": Globe2,
  "Offer Management": Sparkles,
};

const initialsOf = (name) =>
  String(name || "Guest")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

const timeAgo = (value) => {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 1000),
  );
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  return new Date(value).toLocaleDateString();
};

const isGroup = (item) => Boolean(item && typeof item === "object" && item.group);

export default function DashboardLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationRef = useRef(null);
  const role = String(user?.role || "guest")
    .trim()
    .toLowerCase();
  const links = maps[role] || maps.guest;

  const groups = useMemo(() => links.filter(isGroup), [links]);
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(groups.map((group) => [group.group, false])),
  );

  const activeGroup = useMemo(() => {
    const match = groups.find((group) =>
      group.items.some(
        ([to]) => to === location.pathname || location.pathname.startsWith(`${to}/`),
      ),
    );
    return match?.group || null;
  }, [groups, location.pathname]);

  useEffect(() => {
    if (activeGroup) {
      setOpenGroups((current) =>
        current[activeGroup] ? current : { ...current, [activeGroup]: true },
      );
    }
  }, [activeGroup]);

  const toggleGroup = (name) =>
    setOpenGroups((current) => ({ ...current, [name]: !current[name] }));

  const loadNotifications = async () => {
    if (!user || document.visibilityState === "hidden") return;
    try {
      const response = await getMyNotifications();
      const list = Array.isArray(response?.notifications)
        ? response.notifications
        : [];
      setNotifications(list.slice(0, 8));
      setUnreadCount(
        Number(
          response?.unreadCount ?? list.filter((item) => !item.isRead).length,
        ),
      );
    } catch (error) {
      console.error("Notification refresh failed:", error);
    }
  };

  useEffect(() => {
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 30000);
    return () => window.clearInterval(timer);
  }, [user?._id]);

  useEffect(() => {
    const close = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    setOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, []);

  const readOne = async (notification) => {
    if (!notification.isRead) {
      try {
        await markAsRead(notification._id);
      } catch (error) {
        console.error(error);
      }
      setNotifications((items) =>
        items.map((item) =>
          item._id === notification._id ? { ...item, isRead: true } : item,
        ),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    setNotificationsOpen(false);

    navigate(getNotificationDestination(role, notification));
  };

  const readAll = async () => {
    try {
      await markAllAsRead();
      setNotifications((items) =>
        items.map((item) => ({ ...item, isRead: true })),
      );
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  };

  const renderLink = ([to, label]) => {
    const Icon = linkIcons[to] || LayoutDashboard;
    return (
      <NavLink
        key={to}
        to={to}
        end={to === "/dashboard"}
        onClick={() => setOpen(false)}
        className={({ isActive }) => (isActive ? "active" : "")}
      >
        <Icon className="sidebar-link-icon" size={16} strokeWidth={1.7} aria-hidden="true" />
        <span>{label}</span>
        <ChevronRight size={14} aria-hidden="true" />
      </NavLink>
    );
  };

  return (
    <div className="dashboard-shell">
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Workspace navigation">
        <div className="sidebar-brand">
          <span className="logo-mark" aria-hidden="true">G</span>
          <span>
            <b>The Grandelle</b>
            <small>Hotel Management</small>
          </span>
        </div>
        <div className="sidebar-role">
          <span className="sidebar-role-dot" aria-hidden="true" />
          {role} portal
        </div>
        <nav className="sidebar-links" aria-label="Sidebar links">
          {links.map((item) =>
            isGroup(item) ? (
              <div
                className={`sidebar-group ${openGroups[item.group] ? "open" : ""}`}
                key={item.group}
              >
                <button
                  type="button"
                  className="sidebar-group-toggle"
                  aria-expanded={Boolean(openGroups[item.group])}
                  onClick={() => toggleGroup(item.group)}
                >
                  {(() => {
                    const GroupIcon = groupIcons[item.group] || LayoutDashboard;
                    return (
                      <GroupIcon
                        className="sidebar-group-icon"
                        size={15}
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    );
                  })()}
                  <span>{item.group}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
                <div className="sidebar-group-items">
                  {item.items.map(renderLink)}
                </div>
              </div>
            ) : (
              renderLink(item)
            ),
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="sidebar-avatar" aria-hidden="true">{initialsOf(user?.name)}</span>
            <span>
              <strong>{user?.name || "Guest"}</strong>
              <small>{user?.email || "Signed in"}</small>
            </span>
          </div>
          <button
            className="sidebar-logout"
            type="button"
            onClick={() => {
              signOut();
              navigate("/");
            }}
          >
            <LogOut size={16} strokeWidth={1.7} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="dashboard-main">
        <header className="dashboard-top">
          <button
            className="dash-menu"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
          <Link
            to={role === "guest" ? "/dashboard/profile" : "/dashboard"}
            className="dashboard-user"
          >
            <span className="dashboard-user-avatar" aria-hidden="true">
              {initialsOf(user?.name)}
            </span>
            <span className="dashboard-user-copy">
              <small>{role} portal</small>
              <strong>Welcome, {user?.name || "Guest"}</strong>
            </span>
          </Link>
          <div className="dashboard-top-actions">
            <Link to="/" className="dash-visit-site" onClick={() => setOpen(false)}>
              <span>Visit Website</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <div className="notification-center" ref={notificationRef}>
              <button
                type="button"
                className="bell"
                aria-label={
                  unreadCount > 0
                    ? `Open notifications, ${unreadCount} unread`
                    : "Open notifications"
                }
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((value) => !value)}
              >
                <Bell size={18} strokeWidth={1.85} />
                {unreadCount > 0 && (
                  <span className="notification-badge" aria-hidden="true">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <div className="notification-popover">
                  <div className="notification-popover-head">
                    <div>
                      <strong>Notifications</strong>
                      <small>
                        {unreadCount ? `${unreadCount} unread` : "All caught up"}
                      </small>
                    </div>
                    {unreadCount > 0 && (
                      <button type="button" onClick={readAll}>
                        <CheckCheck size={15} />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="notification-popover-list">
                    {notifications.length === 0 ? (
                      <div className="notification-empty">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <button
                          type="button"
                          key={item._id}
                          className={`notification-item ${item.isRead ? "read" : "unread"}`}
                          onClick={() => readOne(item)}
                        >
                          <span className="notification-dot" aria-hidden="true" />
                          <div>
                            <strong>{item.title}</strong>
                            <p>{item.message}</p>
                            <small>
                              {typeLabel(item.type)} · {timeAgo(item.createdAt)}
                            </small>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    className="view-all-notifications"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate("/dashboard/notifications");
                    }}
                  >
                    View all notifications
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}