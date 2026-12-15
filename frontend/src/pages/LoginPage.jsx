import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="px-4 py-16 md:py-20">
      <Card className="mx-auto w-full max-w-md border-t-4 border-t-primary">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="text-center">
            <h1 className="text-3xl font-bold uppercase">Log in</h1>
            <div className="mx-auto mt-3 h-1 w-16 bg-primary" />
            <p className="mt-4 text-sm text-muted">Referrals and reviews from the IBA Karachi community.</p>
          </div>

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
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="-mt-2 text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" disabled={loading} className="w-full uppercase">
            {loading ? "Logging in..." : "Log in"}
          </Button>

          <p className="text-center text-sm text-muted">
            Don't have an account?{" "}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Register
            </Link>
          </p>
        </form>
      </Card>
    </main>
  );
}