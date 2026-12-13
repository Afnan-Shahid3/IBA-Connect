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
  "inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide";

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ReviewCard({ review }) {
  return (
    <Card>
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
      <p className="text-sm font-semibold uppercase tracking-wide">{label}</p>
      <p className="mt-2 text-4xl font-bold">
        {hasValue ? value.toFixed(1) : "–"} <span className="text-2xl text-muted">/ 5</span>
      </p>
      <div
        role="meter"
        aria-label={`${label} average`}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={hasValue ? value : 0}
        className="mx-auto mt-4 h-2 w-3/4 overflow-hidden rounded-full bg-background"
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
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-background text-lg font-bold text-muted"
        >
          {(alumnus.name || "?").charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <Link
            to={`/users/${alumnus.userId}`}
            className="block truncate font-medium text-text hover:text-primary hover:underline"
          >
            {alumnus.name}
          </Link>
          <p className="truncate text-sm text-muted">{alumnus.role}</p>
          {alumnus.graduationYear && (
            <p className="text-sm text-muted">Class of {alumnus.graduationYear}</p>
          )}
        </div>
        <span className={`${chip} ${alumnus.isCurrent ? "text-primary" : "text-muted"}`}>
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
    return <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16 text-muted">Loading company...</main>;
  }
  if (error || !company) {
    return (
      <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16">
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
    <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16">
      <section className="flex flex-wrap items-center justify-between gap-6 border-b border-border pb-8">
        <div className="flex items-center gap-6">
          <div
            aria-hidden="true"
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-card border border-border bg-background text-4xl font-bold text-muted"
          >
            {company.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-3xl font-bold uppercase">{company.name}</h1>
            {company.industry && <p className="mt-1 text-muted">{company.industry}</p>}
          </div>
        </div>
        <Button variant="secondary" onClick={writeReview}>Write a review</Button>
      </section>

      {justReviewed && (
        <p role="status" className="mt-6 rounded-card border border-border bg-surface px-4 py-3">
          Thanks! Your review is published below.
        </p>
      )}

      <section className="mt-8 border-b border-border pb-8">
        <h2 className="text-center text-xl font-bold uppercase">Ratings</h2>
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
        <h2 className="text-xl font-bold uppercase">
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
        <h2 className="text-xl font-bold uppercase">
          Reviews <span className="text-muted">({reviews.length})</span>
        </h2>

        {reviews.length === 0 ? (
          <div className="mt-4 flex flex-col items-start gap-3">
            <p className="text-muted">No reviews yet. Be the first to share what it's like to work here.</p>
            <Button onClick={writeReview}>Write the first review</Button>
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
    </main>
  );
}