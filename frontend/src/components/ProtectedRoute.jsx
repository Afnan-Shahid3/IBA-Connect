import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { hasRole } from "../auth/roles";

// <ProtectedRoute>            -> any logged in user
// <ProtectedRoute role="alumni"> -> logged in alumni only
export default function ProtectedRoute({ role, children }) {
  const { token, user } = useAuth();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && !hasRole(user, role)) {
    return (
      <main className="flex flex-col items-center px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Not allowed</h1>
        <div className="mt-3 h-1 w-56 rounded bg-border" />
        <p className="mt-6 max-w-md text-muted">
          This page is only for {role} accounts.
        </p>
        <Link to="/" className="mt-6 font-medium text-primary hover:underline">
          Back to home
        </Link>
      </main>
    );
  }

  return children;
}
