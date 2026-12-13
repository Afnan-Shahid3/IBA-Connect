import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    program: "",
    graduationYear: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/register/", {
        method: "POST",
        body: {
          name: form.name,
          email: form.email,
          password: form.password,
          program: form.program,
          graduationYear: Number(form.graduationYear),
        },
      });
      navigate("/check-email", { state: { email: form.email } });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="px-4 py-16 md:py-20">
      <Card className="mx-auto w-full max-w-lg border-t-4 border-t-primary">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="text-center">
            <h1 className="text-3xl font-bold uppercase">Register</h1>
            <div className="mx-auto mt-3 h-1 w-16 bg-primary" />
          </div>

          <Input
            label="Full name"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
          />
          <Input
            label="IBA email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            required
          />
          <Input
            label="Password"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Program"
              name="program"
              value={form.program}
              onChange={handleChange}
              required
            />
            <Input
              label="Graduation year"
              name="graduationYear"
              type="number"
              placeholder="e.g. 2028"
              value={form.graduationYear}
              onChange={handleChange}
              required
            />
          </div>

          {error ? (
            <p role="alert" className="text-center text-sm text-error">
              {error}
            </p>
          ) : (
            <p className="text-center text-sm text-muted">
              Use your @khi.iba.edu.pk email. A confirmation link will be sent
              to it.
            </p>
          )}

          <Button type="submit" disabled={loading} className="w-full uppercase">
            {loading ? "Creating account..." : "Create account"}
          </Button>

          <p className="text-center text-sm text-muted">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Log in
            </Link>
          </p>
        </form>
      </Card>
    </main>
  );
}