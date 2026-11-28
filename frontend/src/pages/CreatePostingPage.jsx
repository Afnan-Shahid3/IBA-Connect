import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import Select from "../components/Select";
import Textarea from "../components/Textarea";

const EMPTY = {
  type: "Referral",
  title: "",
  companyId: "",
  roleType: "",
  description: "",
  requirements: "",
  deadline: "",
  externalUrl: "",
};

export default function CreatePostingPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [companies, setCompanies] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isReferral = form.type === "Referral";
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

  useEffect(() => {
    apiRequest("/companies/?pageSize=50", { token })
      .then((result) => setCompanies(result.results))
      .catch((err) => setError(err.message));
  }, [token]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    // Send only the fields that apply to the chosen type
    const body = {
      type: form.type,
      title: form.title.trim(),
      description: form.description.trim(),
      roleType: form.roleType,
      companyId: form.companyId,
      ...(isReferral
        ? { requirements: form.requirements.trim(), deadline: form.deadline }
        : { externalUrl: form.externalUrl.trim() }),
    };

    try {
      const posting = await apiRequest("/postings/", { method: "POST", body, token });
      navigate(`/postings/${posting.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="px-4 py-10">
      <Card className="mx-auto w-full max-w-3xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <h1 className="text-2xl font-bold">Create posting</h1>
            <div className="mt-3 h-1 w-56 rounded bg-border" />
          </div>

          <div>
            <span className="text-sm font-medium">Posting type</span>
            <div className="mt-1 flex gap-3" role="group" aria-label="Posting type">
              {["Referral", "Shared"].map((t) => (
                <Button
                  key={t}
                  variant={form.type === t ? "primary" : "secondary"}
                  aria-pressed={form.type === t}
                  onClick={() => setForm({ ...form, type: t })}
                >
                  {t}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">
              {isReferral
                ? "Applicants apply through IBA Connect with an optional cover note, and you manage their status."
                : "Applicants apply on the company's own site, using the link you provide."}
            </p>
          </div>

          <Input
            label="Title"
            name="title"
            value={form.title}
            onChange={handleChange}
            maxLength={200}
            required
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Select
              label="Company"
              name="companyId"
              value={form.companyId}
              onChange={handleChange}
              required
            >
              <option value="">Select a company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            <Select
              label="Role type"
              name="roleType"
              value={form.roleType}
              onChange={handleChange}
              required
            >
              <option value="">Select a role type</option>
              <option value="internship">Internship</option>
              <option value="fulltime">Full-time</option>
            </Select>
          </div>

          <Textarea
            label="Description"
            name="description"
            value={form.description}
            onChange={handleChange}
            required
          />

          <Textarea
            label="Requirements (Referral only)"
            name="requirements"
            value={form.requirements}
            onChange={handleChange}
            disabled={!isReferral}
            required={isReferral}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Deadline (Referral only)"
              name="deadline"
              type="date"
              min={today}
              value={form.deadline}
              onChange={handleChange}
              disabled={!isReferral}
              required={isReferral}
            />
            <Input
              label="External URL (Shared only)"
              name="externalUrl"
              type="url"
              placeholder="https://..."
              value={form.externalUrl}
              onChange={handleChange}
              disabled={isReferral}
              required={!isReferral}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => navigate("/postings")}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Publishing..." : "Publish"}
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}