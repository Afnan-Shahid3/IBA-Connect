import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import { STATUSES, formatDate } from "../applicationStatus";
import Button from "../components/Button";
import StatusSelect, { statusBadge } from "../components/StatusSelect";

// IC-29 (wireframe page 10): the user's applications, filterable by status.
const PAGE_SIZE = 10;

const tab = "rounded-card border px-4 py-2 text-sm font-semibold uppercase tracking-wide transition-colors";

export default function MyApplicationsPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "";

  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Reset to "loading" when what we fetch changes (done during render, not in the effect)
  const fetchKey = `${token}|${page}|${status}`;
  const [loadedKey, setLoadedKey] = useState(fetchKey);
  if (loadedKey !== fetchKey) {
    setLoadedKey(fetchKey);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let ignore = false;

    const filter = status ? `&status=${status}` : "";
    apiRequest(`/applications/mine/?page=${page}&pageSize=${PAGE_SIZE}${filter}`, { token })
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [token, page, status]);

  function changeStatus(value) {
    setPage(1);
    setSearchParams(value ? { status: value } : {});
  }

  function handleUpdated(updated) {
    setData((current) => ({
      ...current,
      results: current.results.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)),
    }));
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16">
      <h1 className="text-3xl font-bold uppercase">My applications</h1>
      <p className="mt-2 text-sm text-muted">
        You update Shared applications yourself. On Referral postings, the alumnus who posted it
        updates the status.
      </p>

      <div role="tablist" aria-label="Filter by status" className="mt-6 flex flex-wrap gap-3">
        {["", ...STATUSES].map((s) => (
          <button
            key={s || "all"}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => changeStatus(s)}
            className={`${tab} ${
              status === s
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-text hover:bg-background"
            }`}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {loading && <p className="mt-6 text-muted">Loading applications...</p>}
      {!loading && error && <p role="alert" className="mt-6 text-error">{error}</p>}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-6 flex flex-col items-start gap-3">
          <p className="text-muted">
            {status ? `No applications with status ${status}.` : "You haven't applied to anything yet."}
          </p>
          {!status && (
            <Link to="/postings" className="text-primary hover:underline">Browse postings</Link>
          )}
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-6 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-background text-xs font-semibold uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3">Posting</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Applied on</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((a) => (
                  <tr key={a.id} className="border-b border-border align-top last:border-b-0">
                    <td className="px-4 py-4">
                      <Link to={`/postings/${a.posting.id}`} className="font-semibold hover:text-primary">
                        {a.posting.title}
                      </Link>
                      {a.posting.status === "Closed" && (
                        <p className="text-xs text-muted">Posting closed</p>
                      )}
                    </td>
                    <td className="px-4 py-4">{a.posting.company}</td>
                    <td className="px-4 py-4"><span className={statusBadge}>{a.posting.type}</span></td>
                    <td className="px-4 py-4">
                      {a.canUpdate ? (
                        <StatusSelect application={a} token={token} onUpdated={handleUpdated} />
                      ) : (
                        <span className={statusBadge}>{a.status}</span>
                      )}
                      <p className="mt-1 text-xs text-muted">Updated {formatDate(a.statusUpdatedAt)}</p>
                    </td>
                    <td className="px-4 py-4 text-sm">{formatDate(a.appliedAt)}</td>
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
    </main>
  );
}