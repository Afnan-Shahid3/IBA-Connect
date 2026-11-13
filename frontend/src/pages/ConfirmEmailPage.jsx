import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import Button from "../components/Button";

export default function ConfirmEmailPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // send the request only once
    started.current = true;

    apiRequest(`/auth/confirm/${token}/`)
      .then(() => setStatus("success"))
      .catch((err) => {
        setMessage(err.message);
        setStatus("error");
      });
  }, [token]);

  return (
    <main className="flex flex-col items-center px-4 py-24 text-center">
      {status === "loading" && (
        <p className="text-muted">Confirming your email...</p>
      )}

      {status === "success" && (
        <>
          <h1 className="text-2xl font-bold">Account activated</h1>
          <div className="mt-3 h-1 w-56 rounded bg-border" />
          <p className="mt-6 text-muted">Your email is confirmed. You can log in now.</p>
          <Button className="mt-6" onClick={() => navigate("/login")}>
            Log in
          </Button>
        </>
      )}

      {status === "error" && (
        <>
          <h1 className="text-2xl font-bold">Confirmation failed</h1>
          <div className="mt-3 h-1 w-56 rounded bg-border" />
          <p role="alert" className="mt-6 max-w-md text-error">{message}</p>
          <Button variant="secondary" className="mt-6" onClick={() => navigate("/login")}>
            Go to log in
          </Button>
        </>
      )}
    </main>
  );
}