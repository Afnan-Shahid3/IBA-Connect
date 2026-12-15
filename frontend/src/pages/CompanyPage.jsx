import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import AlumniContactLinks from "../components/AlumniContactLinks";

// IC-31 (wireframe page 14): company profile with its reviews.
// IC-33 adds the Ratings section, IC-36 adds "Where our alumni work".
const REVIEWS_PER_PAGE = 5;

const chip =
  "inline-block rounded-card bg-primary-soft px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-primary";

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ReviewCard({ review }) {
  return (
    <Card className="border-l-4 border-l-primary">
      <div className="flex flex-wrap gap-2">
        <span className={chip}>Culture {review.cultureRating}/5</span>
        <span className={chip}>Learning {review.learningRating}/5</span>
        <span className={chip}>Compensation {review.compensationRating}/5</span>
      </div>
      {review.comment ? (
        <p className="mt-4 whitespace-pre-wrap">{review.comment}</p>
      ) : (
        <p className="mt-4 text-sm text-muted">No comment.</p>
      )}
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">
        Anonymous IBA user · {formatDate(review.createdAt)}
      </p>
    </Card>
  );
}

// IC-33: average ratings (wireframe page 14, "Ratings")
const RATING_LABELS = [
  ["culture", "Culture"],
  ["learning", "Learning"],
  ["compensation", "Compensation"],
];

function RatingBox({ label, value }) {
  const hasValue = value !== null && value !== undefined;
  return (
    <Card className="text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <p className="mt-3 font-serif text-5xl font-bold text-primary">
        {hasValue ? value.toFixed(1) : "–"} <span className="text-2xl text-muted">/ 5</span>
      </p>
      <div
        role="meter"
        aria-label={`${label} average`}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={hasValue ? value : 0}
        className="mx-auto mt-5 h-2 w-3/4 overflow-hidden rounded-full bg-primary-soft"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${hasValue ? (value / 5) * 100 : 0}%` }}
        />
      </div>
    </Card>
  );
}

// IC-36: alumni who work or worked here and opted in to company pages.
// IC-37: their contact links, when they also opted in to sharing them.
function AlumnusCard({ alumnus }) {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-primary-soft font-serif text-lg font-bold text-primary"
        >
          {(alumnus.name || "?").charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <Link
            to={`/users/${alumnus.userId}`}
            className="block truncate font-bold text-text hover:text-primary hover:underline"
          >
            {alumnus.name}
          </Link>
          <p className="truncate text-sm text-muted">{alumnus.role}</p>
          {alumnus.graduationYear && (
            <p className="text-sm text-muted">Class of {alumnus.graduationYear}</p>
          )}
        </div>
        <span
          className={`inline-block rounded-card border px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest ${
            alumnus.isCurrent ? "border-success text-success" : "border-border text-muted"
          }`}
        >
          {alumnus.isCurrent ? "Current" : "Former"}
        </span>
      </div>
      {alumnus.contact && <AlumniContactLinks {...alumnus.contact} />}
    </Card>
  );
}

export default function CompanyPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const justReviewed = location.state?.reviewPosted;

  const [company, setCompany] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Reset to "loading" when what we fetch changes (done during render, not in the effect)
  const fetchKey = `${id}|${token}`;
  const [loadedKey, setLoadedKey] = useState(fetchKey);
  if (loadedKey !== fetchKey) {
    setLoadedKey(fetchKey);
    setLoading(true);
    setError("");
    setPage(1);
  }

  useEffect(() => {
    let ignore = false;

    apiRequest(`/companies/${id}/`, { token })
      .then((result) => !ignore && setCompany(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [id, token]);

  const writeReview = () => navigate(`/reviews/new?companyId=${id}`);

  if (loading) {
    return <main className="mx-auto w-full max-w-6xl px-6 py-10 text-muted lg:px-10">Loading company...</main>;
  }
  if (error || !company) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
        <p role="alert" className="text-error">{error || "Company not found."}</p>
      </main>
    );
  }

  // The API returns every review; the page shows them a few at a time.
  const reviews = company.reviews;
  const alumni = company.alumni ?? [];
  const totalPages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));
  const shown = reviews.slice((page - 1) * REVIEWS_PER_PAGE, page * REVIEWS_PER_PAGE);

  return (
    <main>
      {/* Company banner in IBA red */}
      <section className="bg-primary text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-6 py-10 lg:px-10">
          <div className="flex items-center gap-6">
            <div
              aria-hidden="true"
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-card bg-white font-serif text-5xl font-bold text-primary"
            >
              {company.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/75">Company</p>
              <h1 className="mt-1 text-3xl font-bold uppercase md:text-4xl">{company.name}</h1>
              {company.industry && <p className="mt-1 text-white/80">{company.industry}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={writeReview}
            className="rounded-card bg-white px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-primary transition-colors hover:bg-primary-soft"
          >
            Write a review
          </button>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-6 pb-12 lg:px-10">

      {justReviewed && (
        <p role="status" className="mt-6 rounded-card border border-success bg-surface px-4 py-3 text-success">
          Thanks! Your review is published below.
        </p>
      )}

      <section className="mt-8 border-b border-border pb-8">
        <h2 className="text-center text-2xl font-bold uppercase">Ratings</h2>
        <div aria-hidden="true" className="mx-auto mt-3 h-0.5 w-12 bg-primary" />
        <p className="mt-1 text-center text-sm text-muted">
          {reviews.length === 0
            ? "No ratings yet"
            : `Average of ${reviews.length} review${reviews.length === 1 ? "" : "s"}`}
        </p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {RATING_LABELS.map(([key, label]) => (
            <RatingBox key={key} label={label} value={company.averageRatings?.[key]} />
          ))}
        </div>
      </section>

      <section className="mt-8 border-b border-border pb-8">
        <h2 className="flex items-center gap-3 text-xl font-bold uppercase">
          <span aria-hidden="true" className="h-6 w-1 bg-primary" />
          Where our alumni work <span className="text-muted">({alumni.length})</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          IBA alumni who work or worked at {company.name} and chose to be listed.
        </p>
        {alumni.length === 0 ? (
          <p className="mt-4 text-muted">No alumni from {company.name} are listed yet.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {alumni.map((a) => (
              <AlumnusCard key={a.userId} alumnus={a} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 lg:max-w-[66%]">
        <h2 className="flex items-center gap-3 text-xl font-bold uppercase">
          <span aria-hidden="true" className="h-6 w-1 bg-primary" />
          Reviews <span className="text-muted">({reviews.length})</span>
        </h2>

        {reviews.length === 0 ? (
          <div className="mt-4 flex flex-col items-start gap-3">
            <p className="text-muted">No reviews yet. Be the first to share what it's like to work here.</p>
            <Button className="uppercase" onClick={writeReview}>Write the first review</Button>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-col gap-4">
              {shown.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>

            {totalPages > 1 && (
              <nav aria-label="Review pages" className="mt-6 flex items-center justify-center gap-4">
                <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  Prev
                </Button>
                <span className="text-sm text-muted">Page {page} of {totalPages}</span>
                <Button variant="secondary" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </nav>
            )}
          </>
        )}
      </section>
      </div>
    </main>
  );
}