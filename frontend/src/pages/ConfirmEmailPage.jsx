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
          <h1 className="text-3xl font-bold uppercase">Account activated</h1>
          <div className="mt-3 h-1 w-16 bg-primary" />
          <p className="mt-6 text-muted">Your email is confirmed. You can log in now.</p>
          <Button className="mt-8 uppercase" onClick={() => navigate("/login")}>
            Log in
          </Button>
        </>
      )}

      {status === "error" && (
        <>
          <h1 className="text-3xl font-bold uppercase">Confirmation failed</h1>
          <div className="mt-3 h-1 w-16 bg-primary" />
          <p role="alert" className="mt-6 max-w-md text-error">{message}</p>
          <Button variant="secondary" className="mt-8 uppercase" onClick={() => navigate("/login")}>
            Go to log in
          </Button>
        </>
      )}
    </main>
  );
}