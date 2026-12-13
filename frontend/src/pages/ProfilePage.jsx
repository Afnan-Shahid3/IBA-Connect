import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import AlumniOnly from "../components/AlumniOnly";
import ContactLinksCard from "../components/ContactLinksCard";
import WorkHistoryCard from "../components/WorkHistoryCard";

export default function ProfilePage() {
  const { token, user, updateUser } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? "", program: user?.program ?? "" });
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load the latest copy from the server in case it changed elsewhere.
  useEffect(() => {
    apiRequest("/profile/", { token })
      .then((fresh) => {
        updateUser(fresh);
        setForm({ name: fresh.name, program: fresh.program });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function startEditing() {
    setSuccess("");
    setError("");
    setEditing(true);
  }

  function cancel() {
    setForm({ name: user.name, program: user.program });
    setError("");
    setEditing(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.name.trim() || !form.program.trim()) {
      setError("Name and program can't be empty.");
      return;
    }

    setSaving(true);
    try {
      const data = await apiRequest("/profile/", {
        method: "PATCH",
        token,
        body: { name: form.name.trim(), program: form.program.trim() },
      });
      updateUser(data.user);
      setForm({ name: data.user.name, program: data.user.program });
      setSuccess(data.message);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <main className="px-4 py-16 md:py-20">
      <Card className="mx-auto w-full max-w-lg border-t-4 border-t-primary">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="text-center">
            <h1 className="text-3xl font-bold uppercase">My profile</h1>
            <div className="mx-auto mt-3 h-1 w-16 bg-primary" />
          </div>

          {success && (
            <p role="status" className="text-center text-sm text-success">{success}</p>
          )}
          {error && (
            <p role="alert" className="text-center text-sm text-error">{error}</p>
          )}

          <Input label="Full name" name="name" value={form.name}
            onChange={handleChange} disabled={!editing} maxLength={150} required />
          <Input label="Program" name="program" value={form.program}
            onChange={handleChange} disabled={!editing} maxLength={100} required />

          <Input label="IBA email" value={user.email} disabled readOnly />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Role" value={user.role} disabled readOnly />
            <Input label="Graduation year" value={user.graduationYear ?? ""} disabled readOnly />
          </div>
          <p className="-mt-2 text-sm text-muted">
            Email, role and graduation year can't be changed.
          </p>

          {editing ? (
            <div className="flex gap-3">
              <Button type="submit" disabled={saving} className="flex-1">
                {saving ? "Saving..." : "Save changes"}
              </Button>
              <Button variant="secondary" onClick={cancel} disabled={saving} className="flex-1">
                Cancel
              </Button>
            </div>
          ) : (
            <Button onClick={startEditing} disabled={!loaded} className="w-full uppercase">
              {loaded ? "Edit profile" : "Loading..."}
            </Button>
          )}
        </form>
      </Card>
      <AlumniOnly>
        <ContactLinksCard />
        <WorkHistoryCard />
      </AlumniOnly>
      <p className="mx-auto mt-6 w-full max-w-lg text-center text-sm">
        <Link to="/reviews/mine" className="font-medium text-primary hover:underline">
          My reviews
        </Link>
        <span className="text-muted"> · edit or delete the company reviews you've written</span>
      </p>
    </main>
  );
}
