import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";

const PAGE_SIZE = 10;

const badge =
  "inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide";

export default function MyPostingsPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [closing, setClosing] = useState(null); // posting waiting for confirmation
  const [closeError, setCloseError] = useState("");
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

    apiRequest(`/postings/mine/?page=${page}&pageSize=${PAGE_SIZE}`, { token })
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [token, page, reloadKey]);

  async function confirmClose() {
    setBusy(true);
    setCloseError("");
    try {
      await apiRequest(`/postings/${closing.id}/close/`, { method: "PATCH", token });
      setClosing(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setCloseError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My postings</h1>
        <Button variant="secondary" onClick={() => navigate("/postings/new")}>
          + Create posting
        </Button>
      </div>

      {loading && <p className="mt-6 text-muted">Loading postings...</p>}
      {!loading && error && (
        <p role="alert" className="mt-6 text-error">{error}</p>
      )}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-6 flex flex-col items-start gap-3">
          <p className="text-muted">You haven't created any postings yet.</p>
          <Button onClick={() => navigate("/postings/new")}>Create your first posting</Button>
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-6 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left">
              <thead className="border-b border-border text-xs font-semibold uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Applicants</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/postings/${p.id}`)}
                        className="text-left font-semibold hover:text-primary"
                      >
                        {p.title}
                      </button>
                      <p className="text-sm text-muted">{p.company.name}</p>
                    </td>
                    <td className="px-4 py-4"><span className={badge}>{p.type}</span></td>
                    <td className="px-4 py-4"><span className={badge}>{p.status}</span></td>
                    <td className="px-4 py-4">
                      {p.applicationCount == null ? (
                        "—"
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(`/applications/manage?postingId=${p.id}`)}
                          className="text-primary hover:underline"
                        >
                          {p.applicationCount}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {p.status === "Active" ? (
                        <div className="flex gap-2">
                          <Button variant="secondary" onClick={() => navigate(`/postings/${p.id}/edit`)}>
                            Edit
                          </Button>
                          <Button variant="secondary" onClick={() => setClosing(p)}>
                            Close
                          </Button>
                        </div>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4">
            <Button variant="secondary" disabled={!data.previous} onClick={() => setPage(page - 1)}>
              Prev
            </Button>
            <span className="text-sm text-muted">Page {page} of {totalPages}</span>
            <Button variant="secondary" disabled={!data.next} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </nav>
        </>
      )}

      {closing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-text/40 px-4">
          <Card className="w-full max-w-md">
            <h2 className="text-lg font-semibold">Close posting?</h2>
            <p className="mt-2 text-sm text-muted">
              "{closing.title}" will disappear from Browse for new applicants. Existing
              applications stay visible.
            </p>
            {closeError && <p role="alert" className="mt-3 text-sm text-error">{closeError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="secondary" disabled={busy} onClick={() => setClosing(null)}>
                Cancel
              </Button>
              <Button disabled={busy} onClick={confirmClose}>
                {busy ? "Closing..." : "Close posting"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}