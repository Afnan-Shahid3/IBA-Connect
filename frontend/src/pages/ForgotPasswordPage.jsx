import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/password-reset/", {
        method: "POST",
        body: { email },
      });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="px-4 py-16 md:py-20">
      <Card className="mx-auto w-full max-w-md border-t-4 border-t-primary">
        {sent ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <h1 className="text-3xl font-bold uppercase">Check your email</h1>
            <div className="h-1 w-16 bg-primary" />
            <p className="text-muted">
              If an account exists for{" "}
              <span className="font-medium text-text">{email}</span>, we sent a
              link to reset your password. It expires in 1 hour.
            </p>
            <Link to="/login" className="font-medium text-primary hover:underline">
              Back to log in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="text-center">
              <h1 className="text-3xl font-bold uppercase">Forgot password</h1>
              <div className="mx-auto mt-3 h-1 w-16 bg-primary" />
            </div>

            <p className="text-center text-sm text-muted">
              Enter your IBA email and we'll send you a link to reset your password.
            </p>

            {error && (
              <p role="alert" className="text-center text-sm text-error">
                {error}
              </p>
            )}

            <Input
              label="IBA email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Button type="submit" disabled={loading} className="w-full uppercase">
              {loading ? "Sending..." : "Send reset link"}
            </Button>

            <p className="text-center text-sm text-muted">
              Remembered it?{" "}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Log in
              </Link>
            </p>
          </form>
        )}
      </Card>
    </main>
  );
}