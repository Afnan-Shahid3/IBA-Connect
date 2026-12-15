import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import PageHeader from "../components/PageHeader";

// IC-32: the user's own reviews, with edit and delete.
const PAGE_SIZE = 10;

const chip =
  "inline-block rounded-card bg-primary-soft px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-primary";

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function MyReviewsPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.notice;

  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deleting, setDeleting] = useState(null); // review waiting for confirmation
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);

  // Reset to "loading" when what we fetch changes (done during render, not in the effect)
  const fetchKey = `${token}|${page}|${reloadKey}`;
  const [loadedKey, setLoadedKey] = useState(fetchKey);
  if (loadedKey !== fetchKey) {
    setLoadedKey(fetchKey);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let ignore = false;

    apiRequest(`/reviews/mine/?page=${page}&pageSize=${PAGE_SIZE}`, { token })
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [token, page, reloadKey]);

  async function confirmDelete() {
    setBusy(true);
    setDeleteError("");
    try {
      await apiRequest(`/reviews/${deleting.id}/`, { method: "DELETE", token });
      setDeleting(null);
      // Step back a page if this was the last review on it
      if (data.results.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((k) => k + 1);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
      <PageHeader
        eyebrow="Companies"
        title="My reviews"
        description={'Only you can see that these are yours. Everyone else sees "Anonymous IBA user".'}
      >
        <Button className="uppercase" onClick={() => navigate("/reviews/new")}>
          + Write a review
        </Button>
      </PageHeader>

      {notice && (
        <p role="status" className="mt-6 rounded-card border border-success bg-surface px-4 py-3 text-success">
          {notice}
        </p>
      )}

      {loading && <p className="mt-6 text-muted">Loading reviews...</p>}
      {!loading && error && <p role="alert" className="mt-6 text-error">{error}</p>}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-8 rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="font-serif text-xl font-bold">You haven't reviewed any companies yet</p>
          <p className="mt-1 text-sm text-muted">Help other IBA students decide where to apply.</p>
          <Button className="mt-5 uppercase" onClick={() => navigate("/reviews/new")}>
            Write your first review
          </Button>
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-8 flex flex-col gap-4 lg:max-w-[75%]">
            {data.results.map((r) => (
              <Card key={r.id} className="border-l-4 border-l-primary">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/companies/${r.company.id}`}
                      className="font-serif text-xl font-bold hover:text-primary hover:underline"
                    >
                      {r.company.name}
                    </Link>
                    <p className="text-xs text-muted">{formatDate(r.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      className="px-3 py-1.5 text-xs uppercase"
                      onClick={() => navigate(`/reviews/${r.id}/edit`)}
                    >
                      Edit
                    </Button>
                    <button
                      type="button"
                      className="rounded-card border border-border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted transition-colors hover:border-error hover:text-error"
                      onClick={() => setDeleting(r)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className={chip}>Culture {r.cultureRating}/5</span>
                  <span className={chip}>Learning {r.learningRating}/5</span>
                  <span className={chip}>Compensation {r.compensationRating}/5</span>
                </div>
                {r.comment ? (
                  <p className="mt-3 whitespace-pre-wrap">{r.comment}</p>
                ) : (
                  <p className="mt-3 text-sm text-muted">No comment.</p>
                )}
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4 lg:max-w-[75%]">
              <Button variant="secondary" disabled={!data.previous} onClick={() => setPage(page - 1)}>
                Prev
              </Button>
              <span className="text-sm text-muted">Page {page} of {totalPages}</span>
              <Button variant="secondary" disabled={!data.next} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </nav>
          )}
        </>
      )}

      {deleting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-review-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-text/50 px-4"
        >
          <Card className="w-full max-w-md border-t-4 border-t-error">
            <h2 id="delete-review-title" className="text-xl font-bold uppercase">Delete review?</h2>
            <p className="mt-2 text-sm text-muted">
              Your review of "{deleting.company.name}" will be removed from its company page. This
              can't be undone.
            </p>
            {deleteError && <p role="alert" className="mt-3 text-sm text-error">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="secondary" className="uppercase" disabled={busy} onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button variant="danger" className="uppercase" disabled={busy} onClick={confirmDelete}>
                {busy ? "Deleting..." : "Delete review"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}