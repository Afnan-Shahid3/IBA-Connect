import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import CompanyPicker from "../components/CompanyPicker";
import Textarea from "../components/Textarea";
import PageHeader from "../components/PageHeader";

// IC-30 (wireframe page 15): any user can review any company.
// IC-31: opened from a company page, the company comes pre-filled.
// IC-32: /reviews/:id/edit reuses this form to edit your own review.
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
      <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{label}</legend>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${label} ${n} out of 5`}
            onClick={() => onChange(n)}
            className={`h-11 w-12 rounded-card border font-serif text-lg font-bold transition-colors ${
              value === n
                ? "border-primary bg-primary text-white"
                : value && n < value
                  ? "border-primary/40 bg-primary-soft text-primary"
                  : "border-border bg-surface text-text hover:border-primary hover:text-primary"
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
  const { id: reviewId } = useParams(); // set only on /reviews/:id/edit
  const isEdit = Boolean(reviewId);
  const [searchParams] = useSearchParams();
  const companyId = searchParams.get("companyId");

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");

  // Edit: load the review. New from a company page: pre-fill the company.
  useEffect(() => {
    let ignore = false;
    if (isEdit) {
      apiRequest(`/reviews/${reviewId}/`, { token })
        .then((r) => {
          if (ignore) return;
          setForm({
            company: r.company,
            cultureRating: r.cultureRating,
            learningRating: r.learningRating,
            compensationRating: r.compensationRating,
            comment: r.comment ?? "",
          });
        })
        .catch((err) => !ignore && setLoadError(err.message));
    } else if (companyId) {
      apiRequest(`/companies/${companyId}/`, { token })
        .then(({ id, name, industry }) => {
          if (!ignore) setForm((f) => ({ ...f, company: { id, name, industry } }));
        })
        .catch(() => {}); // unknown id: the user just picks the company themselves
    }
    return () => {
      ignore = true;
    };
  }, [isEdit, reviewId, companyId, token]);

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

    const ratings = {
      cultureRating: form.cultureRating,
      learningRating: form.learningRating,
      compensationRating: form.compensationRating,
      comment: form.comment.trim() || null,
    };

    setBusy(true);
    setServerError("");
    try {
      if (isEdit) {
        await apiRequest(`/reviews/${reviewId}/`, { method: "PATCH", token, body: ratings });
        navigate("/reviews/mine", { state: { notice: "Review updated." } });
      } else {
        await apiRequest("/reviews/", {
          method: "POST",
          token,
          body: { companyId: form.company.id, ...ratings },
        });
        navigate(`/companies/${form.company.id}`, { state: { reviewPosted: true } });
      }
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-10">
        <p role="alert" className="text-error">{loadError}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-10">
      <PageHeader
        eyebrow="Companies"
        title={isEdit ? "Edit review" : "Write a review"}
        description="Your name is never shown with your review."
      />
      <Card className="mt-8 border-t-4 border-t-primary">

        {isEdit && !form.company ? (
          <p className="text-muted">Loading review...</p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            {isEdit ? (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted">Company</p>
                <p className="mt-1 rounded-card border border-border bg-background px-3 py-2">
                  {form.company.name}
                </p>
                <p className="mt-1 text-xs text-muted">The company of a review can't be changed.</p>
              </div>
            ) : (
              <div>
                <CompanyPicker
                  value={form.company}
                  onChange={(company) => setForm({ ...form, company })}
                  allowAdd
                />
                {errors.company && <p className="mt-1 text-sm text-error">{errors.company}</p>}
              </div>
            )}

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

            <div className="flex justify-end gap-3 border-t border-border pt-5">
              <Button variant="secondary" className="uppercase" onClick={() => navigate(-1)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" className="uppercase" disabled={busy}>
                {busy ? (isEdit ? "Saving..." : "Submitting...") : isEdit ? "Save changes" : "Submit"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </main>
  );
}