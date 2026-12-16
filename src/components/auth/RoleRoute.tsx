import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import type { UserRole } from "@/lib/roles";

type RoleRouteProps = {
  allowedRoles?: UserRole[];
  children: React.ReactElement;
};

export const RoleRoute = ({ allowedRoles, children }: RoleRouteProps) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const normalizedRole = user?.role?.trim().toUpperCase();
    const isAllowed = Boolean(normalizedRole && allowedRoles.includes(normalizedRole as UserRole));
    if (!isAllowed) {
      return <Navigate to="/" replace />;
    }
  }

  return children;
};

export default RoleRoute;
