import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";

export default function ResetPasswordPage() {
  const { uid, token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await apiRequest("/auth/password-reset/confirm/", {
        method: "POST",
        body: { uid, token, password },
      });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <main className="px-4 py-16">
        <Card className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center">
          <h1 className="text-2xl font-bold">Password updated</h1>
          <div className="h-1 w-48 rounded bg-border" />
          <p className="text-muted">You can now log in with your new password.</p>
          <Button onClick={() => navigate("/login")}>Log in</Button>
        </Card>
      </main>
    );
  }

  return (
    <main className="px-4 py-16">
      <Card className="mx-auto w-full max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="text-center">
            <h1 className="text-2xl font-bold">Reset password</h1>
            <div className="mx-auto mt-3 h-1 w-48 rounded bg-border" />
          </div>

          {error && (
            <p role="alert" className="text-center text-sm text-error">
              {error}
            </p>
          )}

          <Input
            label="New password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            label="Confirm new password"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Saving..." : "Set new password"}
          </Button>

          <p className="text-center text-sm text-muted">
            Link not working?{" "}
            <Link
              to="/forgot-password"
              className="font-medium text-primary hover:underline"
            >
              Request a new one
            </Link>
          </p>
        </form>
      </Card>
    </main>
  );
}