import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import Select from "../components/Select";
import Textarea from "../components/Textarea";
import CompanyPicker from "../components/CompanyPicker";

const EMPTY = {
  type: "Referral",
  title: "",
  company: null,
  roleType: "",
  description: "",
  requirements: "",
  deadline: "",
  externalUrl: "",
};

// The same page is used to create a posting and to edit one (IC-19).
// /postings/new -> create, /postings/:id/edit -> edit
export default function CreatePostingPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");

  // When editing, fill the form with the current posting
  useEffect(() => {
    if (!isEdit) return;
    let ignore = false;
    apiRequest(`/postings/${id}/`, { token })
      .then((p) => {
        if (ignore) return;
        if (p.createdBy !== user?.id) {
          setLoadError("You can only edit your own postings.");
          return;
        }
        setForm({
          type: p.type,
          title: p.title,
          company: p.company,
          roleType: p.roleType,
          description: p.description,
          requirements: p.requirements || "",
          deadline: p.deadline || "",
          externalUrl: p.externalUrl || "",
        });
      })
      .catch((err) => !ignore && setLoadError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [id, isEdit, token, user?.id]);

  const isReferral = form.type === "Referral";
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD


  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.company) {
      setError("Select a company.");
      return;
    }
    setError("");
    setSubmitting(true);

    // Send only the fields that apply to the chosen type
    const body = {
      type: form.type,
      title: form.title.trim(),
      description: form.description.trim(),
      roleType: form.roleType,
      companyId: form.company.id,
      ...(isReferral
        ? { requirements: form.requirements.trim(), deadline: form.deadline }
        : { externalUrl: form.externalUrl.trim() }),
    };

    try {
      const posting = isEdit
        ? await apiRequest(`/postings/${id}/`, { method: "PUT", body, token })
        : await apiRequest("/postings/", { method: "POST", body, token });
      navigate(`/postings/${posting.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-muted">Loading posting...</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-10">
        <p role="alert" className="text-error">{loadError}</p>
        <Button variant="secondary" onClick={() => navigate("/postings")}>
          Back to browse
        </Button>
      </main>
    );
  }

  return (
    <main className="px-4 py-10">
      <Card className="mx-auto w-full max-w-3xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <h1 className="text-2xl font-bold">{isEdit ? "Edit posting" : "Create posting"}</h1>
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
                  disabled={isEdit && form.type !== t}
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
            {isEdit && (
              <p className="mt-1 text-sm text-muted">The posting type can't be changed after publishing.</p>
            )}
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
            <CompanyPicker
              value={form.company}
              onChange={(company) => setForm({ ...form, company })}
              allowAdd
            />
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
              min={isEdit ? undefined : today} // an old deadline can be kept when editing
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
            <Button
              variant="secondary"
              onClick={() => navigate(isEdit ? `/postings/${id}` : "/postings")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {isEdit
                ? submitting ? "Saving..." : "Save changes"
                : submitting ? "Publishing..." : "Publish"}
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}