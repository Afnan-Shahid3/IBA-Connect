import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import CompanyPicker from "../components/CompanyPicker";
import Textarea from "../components/Textarea";

// IC-30 (wireframe page 15): any user can review any company.
const RATINGS = [
  { key: "cultureRating", label: "Culture" },
  { key: "learningRating", label: "Learning experience" },
  { key: "compensationRating", label: "Compensation transparency" },
];

const EMPTY = {
  company: null,
  cultureRating: null,
  learningRating: null,
  compensationRating: null,
  comment: "",
};

function RatingPicker({ label, value, onChange, error }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium uppercase tracking-wide text-text">{label}</legend>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${label} ${n} out of 5`}
            onClick={() => onChange(n)}
            className={`h-11 w-12 rounded-card border font-semibold transition-colors ${
              value === n
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-text hover:bg-background"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-sm text-error">{error}</p>}
    </fieldset>
  );
}

export default function WriteReviewPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [submittedFor, setSubmittedFor] = useState(null); // company name after success

  function validate() {
    const found = {};
    if (!form.company) found.company = "Choose a company.";
    for (const { key, label } of RATINGS) {
      if (!form[key]) found[key] = `Rate ${label.toLowerCase()} from 1 to 5.`;
    }
    if (form.comment.length > 2000) found.comment = "Keep the comment under 2000 characters.";
    return found;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    setServerError("");
    try {
      await apiRequest("/reviews/", {
        method: "POST",
        token,
        body: {
          companyId: form.company.id,
          cultureRating: form.cultureRating,
          learningRating: form.learningRating,
          compensationRating: form.compensationRating,
          comment: form.comment.trim() || null,
        },
      });
      setSubmittedFor(form.company.name);
      setForm(EMPTY);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 py-10 lg:px-16">
      <Card className="mx-auto w-full max-w-2xl">
        <h1 className="text-3xl font-bold uppercase">Write a review</h1>
        <p className="mt-2 text-sm text-muted">
          Your name is never shown with your review.
        </p>

        {submittedFor ? (
          <div className="mt-6 flex flex-col items-start gap-4">
            <p role="status">
              Thanks! Your review of <span className="font-semibold">{submittedFor}</span> is published.
            </p>
            <div className="flex gap-3">
              <Button onClick={() => setSubmittedFor(null)}>Write another</Button>
              <Button variant="secondary" onClick={() => navigate("/postings")}>
                Browse postings
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-6">
            <div>
              <CompanyPicker
                value={form.company}
                onChange={(company) => setForm({ ...form, company })}
                allowAdd
              />
              {errors.company && <p className="mt-1 text-sm text-error">{errors.company}</p>}
            </div>

            {RATINGS.map(({ key, label }) => (
              <RatingPicker
                key={key}
                label={label}
                value={form[key]}
                onChange={(n) => setForm({ ...form, [key]: n })}
                error={errors[key]}
              />
            ))}

            <Textarea
              label="Comment (optional)"
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
              error={errors.comment}
              maxLength={2000}
            />

            {serverError && <p role="alert" className="text-sm text-error">{serverError}</p>}

            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => navigate(-1)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Submitting..." : "Submit"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </main>
  );
}