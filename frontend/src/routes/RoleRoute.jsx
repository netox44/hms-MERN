import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RoleRoute({ roles, children }) {
    const { user } = useAuth();
    const currentRole = String(user?.role || "").trim().toLowerCase();
    const allowedRoles = roles.map((role) => String(role).trim().toLowerCase());

    if (allowedRoles.includes(currentRole)) {
        return children;
    }

    return <Navigate to="/dashboard" replace />;
}
