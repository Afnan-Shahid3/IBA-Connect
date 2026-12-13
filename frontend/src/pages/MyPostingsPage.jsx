import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import TypeBadge from "../components/TypeBadge";

const PAGE_SIZE = 10;

const statusLook = {
  Active: "border-success text-success",
  Closed: "border-border bg-background text-muted",
};

const smallButton = "px-3 py-1.5 text-xs uppercase";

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
    <main className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Alumni</p>
          <h1 className="mt-2 text-3xl font-bold uppercase md:text-4xl">My postings</h1>
          <div aria-hidden="true" className="mt-4 h-1 w-16 bg-primary" />
        </div>
        <Button className="uppercase" onClick={() => navigate("/postings/new")}>
          + Create posting
        </Button>
      </div>

      {loading && <p className="mt-8 text-muted">Loading postings...</p>}
      {!loading && error && (
        <p role="alert" className="mt-8 text-error">{error}</p>
      )}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-8 rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="font-serif text-xl font-bold">You haven't created any postings yet</p>
          <p className="mt-1 text-sm text-muted">
            Refer a student into your company, or share a role you've seen.
          </p>
          <Button className="mt-5 uppercase" onClick={() => navigate("/postings/new")}>
            Create your first posting
          </Button>
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-8 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left">
              <thead className="border-b-2 border-primary bg-primary-soft text-[11px] font-bold uppercase tracking-widest text-primary">
                <tr>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Applicants</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-border align-middle transition-colors last:border-b-0 hover:bg-background"
                  >
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/postings/${p.id}`)}
                        className="text-left font-bold text-text hover:text-primary hover:underline"
                      >
                        {p.title}
                      </button>
                      <p className="text-sm text-muted">{p.company.name}</p>
                    </td>
                    <td className="px-5 py-4"><TypeBadge type={p.type} /></td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-block rounded-card border px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest ${
                          statusLook[p.status] ?? statusLook.Closed
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {p.applicationCount == null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(`/applications/manage?postingId=${p.id}`)}
                          className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
                        >
                          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-primary-soft px-2 text-sm">
                            {p.applicationCount}
                          </span>
                          <span className="text-xs uppercase tracking-wide">View</span>
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {p.status === "Active" ? (
                        <div className="flex gap-2">
                          <Button
                            variant="secondary"
                            className={smallButton}
                            onClick={() => navigate(`/postings/${p.id}/edit`)}
                          >
                            Edit
                          </Button>
                          <button
                            type="button"
                            className={`${smallButton} rounded-card border border-border bg-surface font-semibold tracking-wide text-muted transition-colors hover:border-primary hover:text-primary`}
                            onClick={() => setClosing(p)}
                          >
                            Close
                          </button>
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

          {totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4">
              <Button
                variant="secondary"
                className="uppercase"
                disabled={!data.previous}
                onClick={() => setPage(page - 1)}
              >
                Prev
              </Button>
              <span className="text-sm text-muted">Page {page} of {totalPages}</span>
              <Button
                variant="secondary"
                className="uppercase"
                disabled={!data.next}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}

      {closing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-posting-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-text/50 px-4"
        >
          <Card className="w-full max-w-md border-t-4 border-t-primary">
            <h2 id="close-posting-title" className="text-xl font-bold uppercase">Close posting?</h2>
            <p className="mt-3 text-sm text-muted">
              <span className="font-bold text-text">{closing.title}</span> will disappear from
              Browse for new applicants. Existing applications stay visible.
            </p>
            {closeError && <p role="alert" className="mt-3 text-sm text-error">{closeError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="secondary"
                className="uppercase"
                disabled={busy}
                onClick={() => setClosing(null)}
              >
                Cancel
              </Button>
              <Button className="uppercase" disabled={busy} onClick={confirmClose}>
                {busy ? "Closing..." : "Close posting"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
