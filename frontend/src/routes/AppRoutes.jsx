import {lazy,Suspense} from "react";
import { Routes, Route, Link } from "react-router-dom";

import DashboardLayout from "../components/layout/DashboardLayout";
import EstateLayout from "../components/estate/EstateLayout";

import ProtectedRoute from "./ProtectedRoute";
import RoleRoute from "./RoleRoute";
import { useAuth } from "../context/AuthContext";





const Home = lazy(() => import("../pages/estate/Home"));
const Hotel = lazy(() => import("../pages/estate/Hotel"));
const Rooms = lazy(() => import("../pages/estate/Rooms"));
const RoomDetails = lazy(() => import("../pages/estate/RoomDetails"));
const Dining = lazy(() => import("../pages/estate/Dining"));
const Gardens = lazy(() => import("../pages/estate/Gardens"));
const SpaLiving = lazy(() => import("../pages/estate/Spa"));
const Experiences = lazy(() => import("../pages/estate/Experiences"));
const GalleryPage = lazy(() => import("../pages/estate/GalleryPage"));
const Location = lazy(() => import("../pages/estate/Location"));
const Contact = lazy(() => import("../pages/estate/Contact"));
const Booking = lazy(() => import("../pages/estate/Booking"));
const Packages = lazy(() => import("../pages/estate/Packages"));
const Legal = lazy(() => import("../pages/estate/Legal"));





const Login = lazy(() => import("../pages/auth/Login"));
const Register = lazy(() => import("../pages/auth/Register"));





const Overview = lazy(() => import("../pages/common/Overview"));





const Reservations = lazy(() => import("../pages/guest/Reservations"));
const ReservationDetails = lazy(() => import("../pages/guest/ReservationDetails"));
const Profile = lazy(() => import("../pages/guest/Profile"));
const Feedback = lazy(() => import("../pages/guest/Feedback"));
const Services = lazy(() => import("../pages/guest/Services"));
const ServiceBookings = lazy(() => import("../pages/guest/ServiceBookings"));
const Notifications = lazy(() => import("../pages/guest/Notifications"));
const GuestContactMessages = lazy(() => import("../pages/guest/ContactMessages"));
const HousekeepingTasks = lazy(() => import("../pages/housekeeping/Tasks"));





const Users = lazy(() => import("../pages/admin/Users"));
const Activity = lazy(() => import("../pages/admin/Activity"));
const RoomsAdmin = lazy(() => import("../pages/admin/Rooms"));
const RoomTypesAdmin = lazy(() => import("../pages/admin/RoomTypes"));
const PackagesAdmin = lazy(() => import("../pages/admin/Packages"));
const OfferBookingsAdmin = lazy(() => import("../pages/admin/OfferBookings"));
const OfferReservations = lazy(() => import("../pages/guest/OfferReservations"));
const ServicesAdmin = lazy(() => import("../pages/admin/Services"));
const ServiceBookingsAdmin = lazy(() => import("../pages/admin/ServiceBookings"));
const Reports = lazy(() => import("../pages/admin/Reports"));
const ContactMessages = lazy(() => import("../pages/admin/ContactMessages"));
const Enquiries = lazy(() => import("../pages/admin/Enquiries"));
const MediaLibrary = lazy(() => import("../pages/admin/Media"));
const WebsiteContent = lazy(() => import("../pages/admin/WebsiteContent"));





const Housekeeping=lazy(()=>import("../pages/manager/Operations").then(m=>({default:m.Housekeeping})));
const Maintenance = lazy(() => import("../pages/manager/Maintenance"));

const ServiceRequests = lazy(() => import("../pages/staff/ServiceRequests"));





const CheckIn=lazy(()=>import("../pages/receptionist/FrontDesk").then(m=>({default:m.CheckIn})));
const CheckOut=lazy(()=>import("../pages/receptionist/FrontDesk").then(m=>({default:m.CheckOut})));
const Billing = lazy(() => import("../pages/receptionist/Billing"));
const Invoices = lazy(() => import("../pages/guest/Invoices"));
const Invoice = lazy(() => import("../pages/common/Invoice"));





function ContactMessagesRoute() {
  const { user } = useAuth();
  return (
    <RoleRoute roles={["admin", "guest"]}>
      {user?.role === "admin" ? <ContactMessages /> : <GuestContactMessages />}
    </RoleRoute>
  );
}

function NotFound() {
  return (
    <div className="page-estate">
      <section className="section-pad">
        <div className="estate-container not-found">
          <span className="eyebrow">Page not found</span>
          <h1>The path leads nowhere.</h1>
          <p>
            The page you are looking for has moved, or was never here. The house
            is still open — begin again at the gate.
          </p>
          <Link to="/" className="btn-estate is-dark">
            Return to The Grandelle
          </Link>
        </div>
      </section>
    </div>
  );
}





export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="route-loading" role="status" aria-live="polite">Preparing your visit…</div>}><Routes>
      

      <Route element={<EstateLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/hotel" element={<Hotel />} />
        <Route path="/about" element={<Hotel />} />
        <Route path="/rooms" element={<Rooms />} />
        <Route path="/rooms/:id" element={<RoomDetails />} />
        <Route path="/offers" element={<Packages />} />
        <Route path="/dining" element={<Dining />} />
        <Route path="/gardens" element={<Gardens />} />
        <Route path="/spa" element={<SpaLiving />} />
        <Route path="/experiences" element={<Experiences />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/location" element={<Location />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/booking" element={<Booking />} />
        <Route path="/book/:roomId" element={<Booking />} />
        <Route path="/privacy" element={<Legal page="privacy" />} />
        <Route path="/terms" element={<Legal page="terms" />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        
        <Route index element={<Overview />} />

        
        <Route
          path="reservations"
          element={
            <RoleRoute roles={["guest", "admin", "manager", "receptionist"]}>
              <Reservations />
            </RoleRoute>
          }
        />

        <Route
          path="reservations/:id"
          element={
            <RoleRoute roles={["guest", "admin", "manager", "receptionist"]}>
              <ReservationDetails />
            </RoleRoute>
          }
        />

        
        <Route
          path="profile"
          element={
            <RoleRoute roles={["guest"]}>
              <Profile />
            </RoleRoute>
          }
        />

        
        <Route
          path="feedback"
          element={
            <RoleRoute roles={["guest", "manager", "admin"]}>
              <Feedback />
            </RoleRoute>
          }
        />

        
        <Route
          path="services"
          element={
            <RoleRoute roles={["guest", "admin", "manager", "receptionist"]}>
              <Services />
            </RoleRoute>
          }
        />

        <Route
          path="service-bookings"
          element={
            <RoleRoute roles={["guest"]}>
              <ServiceBookings />
            </RoleRoute>
          }
        />

        <Route
          path="offer-reservations"
          element={
            <RoleRoute roles={["guest"]}>
              <OfferReservations />
            </RoleRoute>
          }
        />

        <Route
          path="offer-bookings"
          element={
            <RoleRoute roles={["admin", "manager"]}>
              <OfferBookingsAdmin />
            </RoleRoute>
          }
        />

        <Route
          path="facility-reservations"
          element={
            <RoleRoute roles={["admin", "manager", "receptionist"]}>
              <ServiceBookingsAdmin />
            </RoleRoute>
          }
        />

        
        <Route path="notifications" element={<Notifications />} />

        
        <Route path="website" element={<RoleRoute roles={["admin"]}><WebsiteContent /></RoleRoute>} />
        <Route
          path="users"
          element={
            <RoleRoute roles={["admin"]}>
              <Users />
            </RoleRoute>
          }
        />

        <Route
          path="activity"
          element={
            <RoleRoute roles={["admin"]}>
              <Activity />
            </RoleRoute>
          }
        />

        <Route
          path="team-activity"
          element={
            <RoleRoute roles={["manager", "receptionist", "housekeeping"]}>
              <Activity />
            </RoleRoute>
          }
        />

        <Route
          path="rooms"
          element={
            <RoleRoute roles={["admin", "manager"]}>
              <RoomsAdmin />
            </RoleRoute>
          }
        />

        <Route
          path="room-types"
          element={
            <RoleRoute roles={["admin", "manager"]}>
              <RoomTypesAdmin />
            </RoleRoute>
          }
        />

        <Route
          path="packages"
          element={
            <RoleRoute roles={["admin", "manager"]}>
              <PackagesAdmin />
            </RoleRoute>
          }
        />

        <Route
          path="service-catalogue"
          element={
            <RoleRoute roles={["admin"]}>
              <ServicesAdmin />
            </RoleRoute>
          }
        />

        <Route path="contact-messages" element={<ContactMessagesRoute />} />

        <Route
          path="enquiries"
          element={
            <RoleRoute roles={["admin", "manager", "receptionist"]}>
              <Enquiries />
            </RoleRoute>
          }
        />

        <Route
          path="media"
          element={
            <RoleRoute roles={["admin"]}>
              <MediaLibrary />
            </RoleRoute>
          }
        />

        <Route
          path="reports"
          element={
            <RoleRoute roles={["admin", "manager"]}>
              <Reports />
            </RoleRoute>
          }
        />

        
        <Route
          path="housekeeping"
          element={
            <RoleRoute roles={["admin", "manager"]}>
              <Housekeeping />
            </RoleRoute>
          }
        />

        
        <Route
          path="housekeeping-tasks"
          element={
            <RoleRoute roles={["admin", "manager", "housekeeping"]}>
              <HousekeepingTasks />
            </RoleRoute>
          }
        />

        <Route
          path="maintenance"
          element={
            <RoleRoute
              roles={["admin", "manager"]}
            >
              <Maintenance />
            </RoleRoute>
          }
        />

        
        <Route
          path="check-in"
          element={
            <RoleRoute roles={["receptionist", "admin", "manager"]}>
              <CheckIn />
            </RoleRoute>
          }
        />

        
        <Route
          path="check-out"
          element={
            <RoleRoute roles={["receptionist", "admin", "manager"]}>
              <CheckOut />
            </RoleRoute>
          }
        />

        
        <Route
          path="billing"
          element={
            <RoleRoute roles={["receptionist", "admin", "manager"]}>
              <Billing />
            </RoleRoute>
          }
        />

        
        <Route
          path="invoices"
          element={
            <RoleRoute roles={["guest"]}>
              <Invoices />
            </RoleRoute>
          }
        />

        <Route
          path="invoices/:id"
          element={
            <RoleRoute roles={["guest", "admin", "manager", "receptionist"]}>
              <Invoice />
            </RoleRoute>
          }
        />

        
        <Route
          path="service-requests"
          element={
            <RoleRoute roles={["receptionist", "manager", "admin"]}>
              <ServiceRequests />
            </RoleRoute>
          }
        />
      </Route>
    </Routes></Suspense>
  );
}
