import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";

// IC-32: the user's own reviews, with edit and delete.
const PAGE_SIZE = 10;

const chip =
  "inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide";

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
    <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold uppercase">My reviews</h1>
          <p className="mt-2 text-sm text-muted">
            Only you can see that these are yours. Everyone else sees "Anonymous IBA user".
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate("/reviews/new")}>
          + Write a review
        </Button>
      </div>

      {notice && (
        <p role="status" className="mt-6 rounded-card border border-border bg-surface px-4 py-3">
          {notice}
        </p>
      )}

      {loading && <p className="mt-6 text-muted">Loading reviews...</p>}
      {!loading && error && <p role="alert" className="mt-6 text-error">{error}</p>}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-6 flex flex-col items-start gap-3">
          <p className="text-muted">You haven't reviewed any companies yet.</p>
          <Button onClick={() => navigate("/reviews/new")}>Write your first review</Button>
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-6 flex flex-col gap-4 lg:max-w-[66%]">
            {data.results.map((r) => (
              <Card key={r.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/companies/${r.company.id}`}
                      className="text-lg font-semibold hover:text-primary"
                    >
                      {r.company.name}
                    </Link>
                    <p className="text-xs text-muted">{formatDate(r.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => navigate(`/reviews/${r.id}/edit`)}>
                      Edit
                    </Button>
                    <Button variant="danger" onClick={() => setDeleting(r)}>
                      Delete
                    </Button>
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
            <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4 lg:max-w-[66%]">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-text/40 px-4">
          <Card className="w-full max-w-md">
            <h2 className="text-lg font-semibold">Delete review?</h2>
            <p className="mt-2 text-sm text-muted">
              Your review of "{deleting.company.name}" will be removed from its company page. This
              can't be undone.
            </p>
            {deleteError && <p role="alert" className="mt-3 text-sm text-error">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button variant="danger" disabled={busy} onClick={confirmDelete}>
                {busy ? "Deleting..." : "Delete review"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}