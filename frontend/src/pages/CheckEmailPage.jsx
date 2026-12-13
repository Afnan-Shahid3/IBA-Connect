import { useLocation, useNavigate } from "react-router-dom";
import Button from "../components/Button";

export default function CheckEmailPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const email = state?.email;

  return (
    <main className="flex flex-col items-center px-4 py-24 text-center">
      <div className="flex h-28 w-28 items-center justify-center rounded-full bg-primary-soft">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="h-14 w-14 text-primary"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>
      </div>

      <h1 className="mt-6 text-3xl font-bold uppercase">Check your email</h1>
      <div className="mt-3 h-1 w-16 bg-primary" />

      <p className="mt-6 max-w-md text-muted">
        We sent a confirmation link to{" "}
        {email ? (
          <span className="font-medium text-text">{email}</span>
        ) : (
          "your IBA email"
        )}
        . Open it to activate your account. The link expires in 24 hours.
      </p>

      <Button variant="secondary" className="mt-8 uppercase" onClick={() => navigate("/login")}>
        Back to log in
      </Button>
    </main>
  );
}