import { useLocation, useNavigate } from "react-router-dom";
import Button from "../components/Button";

export default function CheckEmailPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const email = state?.email;

  return (
    <main className="flex flex-col items-center px-4 py-24 text-center">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="h-20 w-20 text-primary"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>

      <h1 className="mt-6 text-2xl font-bold">Check your email</h1>
      <div className="mt-3 h-1 w-56 rounded bg-border" />

      <p className="mt-6 max-w-md text-muted">
        We sent a confirmation link to{" "}
        {email ? (
          <span className="font-medium text-text">{email}</span>
        ) : (
          "your IBA email"
        )}
        . Open it to activate your account. The link expires in 24 hours.
      </p>

      <Button variant="secondary" className="mt-6" onClick={() => navigate("/login")}>
        Back to log in
      </Button>
    </main>
  );
}