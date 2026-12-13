import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import { STATUSES, formatDate, statusBadge } from "../applicationStatus";
import Button from "../components/Button";
import StatusSelect from "../components/StatusSelect";
import TypeBadge from "../components/TypeBadge";

// IC-29 (wireframe page 10): the user's applications, filterable by status.
const PAGE_SIZE = 10;

const tab = "rounded-card border px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors";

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
    <main className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Your tracker</p>
      <h1 className="mt-2 text-3xl font-bold uppercase md:text-4xl">My applications</h1>
      <div aria-hidden="true" className="mt-4 h-1 w-16 bg-primary" />
      <p className="mt-4 max-w-2xl text-sm text-muted">
        You update Shared applications yourself. On Referral postings, the alumnus who posted it
        updates the status.
      </p>

      <div role="tablist" aria-label="Filter by status" className="mt-8 flex flex-wrap gap-2">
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
                : "border-border bg-surface text-muted hover:border-primary hover:text-primary"
            }`}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {loading && <p className="mt-6 text-muted">Loading applications...</p>}
      {!loading && error && <p role="alert" className="mt-6 text-error">{error}</p>}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-6 rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="font-serif text-xl font-bold">
            {status ? `No applications marked ${status}` : "You haven't applied to anything yet"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {status ? "Try another status." : "Find a referral or shared role to get started."}
          </p>
          {!status && (
            <Link
              to="/postings"
              className="mt-5 inline-block rounded-card border border-primary bg-primary px-4 py-2 text-sm font-bold uppercase tracking-wide text-white hover:bg-primary-dark"
            >
              Browse postings
            </Link>
          )}
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-6 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left">
              <thead className="border-b-2 border-primary bg-primary-soft text-[11px] font-bold uppercase tracking-widest text-primary">
                <tr>
                  <th className="px-5 py-3">Posting</th>
                  <th className="px-5 py-3">Company</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Applied on</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-border align-top transition-colors last:border-b-0 hover:bg-background"
                  >
                    <td className="px-5 py-4">
                      <Link
                        to={`/postings/${a.posting.id}`}
                        className="font-bold text-text hover:text-primary hover:underline"
                      >
                        {a.posting.title}
                      </Link>
                      {a.posting.status === "Closed" && (
                        <p className="mt-0.5 text-xs text-muted">Posting closed</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm">{a.posting.company}</td>
                    <td className="px-5 py-4"><TypeBadge type={a.posting.type} /></td>
                    <td className="px-5 py-4">
                      {a.canUpdate ? (
                        <StatusSelect application={a} token={token} onUpdated={handleUpdated} />
                      ) : (
                        <span className={statusBadge(a.status)}>{a.status}</span>
                      )}
                      <p className="mt-1 text-xs text-muted">Updated {formatDate(a.statusUpdatedAt)}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted">{formatDate(a.appliedAt)}</td>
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
    </main>
  );
}
