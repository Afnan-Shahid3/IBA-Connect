import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import { formatDate } from "../applicationStatus";
import Button from "../components/Button";
import Card from "../components/Card";
import StatusSelect from "../components/StatusSelect";

// IC-27 (wireframe page 18): the alumnus updates applicant status on their Referral postings.
const PAGE_SIZE = 10;

function Avatar({ name }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-primary-soft font-serif text-base font-bold text-primary"
    >
      {name?.[0]?.toUpperCase() || "?"}
    </span>
  );
}

export default function ManageApplicationsPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const postingId = searchParams.get("postingId") || "";

  const [postings, setPostings] = useState([]);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noteFor, setNoteFor] = useState(null); // application whose cover note is open

  // Referral postings for the filter dropdown
  useEffect(() => {
    apiRequest(`/postings/mine/?type=Referral&pageSize=50`, { token })
      .then((result) => setPostings(result.results))
      .catch(() => setPostings([]));
  }, [token]);

  // Reset to "loading" when what we fetch changes (done during render, not in the effect)
  const fetchKey = `${token}|${page}|${postingId}`;
  const [loadedKey, setLoadedKey] = useState(fetchKey);
  if (loadedKey !== fetchKey) {
    setLoadedKey(fetchKey);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let ignore = false;

    const filter = postingId ? `&postingId=${postingId}` : "";
    apiRequest(`/applications/manage/?page=${page}&pageSize=${PAGE_SIZE}${filter}`, { token })
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [token, page, postingId]);

  function changePosting(value) {
    setPage(1);
    setSearchParams(value ? { postingId: value } : {});
  }

  function handleUpdated(updated) {
    setData((current) => ({
      ...current,
      results: current.results.map((a) =>
        a.id === updated.id
          ? { ...a, status: updated.status, statusUpdatedAt: updated.statusUpdatedAt }
          : a
      ),
    }));
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Alumni</p>
      <h1 className="mt-2 text-3xl font-bold uppercase md:text-4xl">Manage applications</h1>
      <div aria-hidden="true" className="mt-4 h-1 w-16 bg-primary" />
      <p className="mt-4 max-w-2xl text-sm text-muted">
        Applicants to your Referral postings. Status only moves forward; Offer and Rejected are final.
      </p>

      <label className="mt-8 flex w-full max-w-md flex-col gap-1">
        <span className="text-xs font-bold uppercase tracking-widest text-muted">Filter by posting</span>
        <select
          value={postingId}
          onChange={(e) => changePosting(e.target.value)}
          className="w-full rounded-card border border-border bg-surface px-3 py-2 text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
        >
          <option value="">All Referral postings</option>
          {postings.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
      </label>

      {loading && <p className="mt-6 text-muted">Loading applications...</p>}
      {!loading && error && <p role="alert" className="mt-6 text-error">{error}</p>}

      {!loading && !error && data && data.results.length === 0 && (
        <div className="mt-6 rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="font-serif text-xl font-bold">No applications yet</p>
          <p className="mt-1 text-sm text-muted">
            {postingId
              ? "Nobody has applied to this posting so far."
              : "When students apply to your Referral postings, they show up here."}
          </p>
        </div>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-6 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left">
              <thead className="border-b-2 border-primary bg-primary-soft text-[11px] font-bold uppercase tracking-widest text-primary">
                <tr>
                  <th className="px-5 py-3">Applicant</th>
                  <th className="px-5 py-3">Posting</th>
                  <th className="px-5 py-3">Cover note</th>
                  <th className="px-5 py-3">Applied on</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-border align-middle transition-colors last:border-b-0 hover:bg-background"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={a.applicant.name} />
                        <div className="min-w-0">
                          <p className="font-bold">{a.applicant.name}</p>
                          <p className="truncate text-sm text-muted">{a.applicant.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-bold">{a.posting.title}</p>
                      <p className="text-sm text-muted">{a.posting.company}</p>
                    </td>
                    <td className="px-5 py-4">
                      {a.coverNote ? (
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs uppercase"
                          onClick={() => setNoteFor(a)}
                        >
                          View
                        </Button>
                      ) : (
                        <span className="text-sm text-muted">None</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm text-muted">{formatDate(a.appliedAt)}</td>
                    <td className="px-5 py-4">
                      <StatusSelect application={a} token={token} onUpdated={handleUpdated} />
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

      {noteFor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cover-note-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-text/50 px-4"
        >
          <Card className="w-full max-w-lg border-t-4 border-t-primary">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Cover note</p>
            <h2 id="cover-note-title" className="mt-1 text-xl font-bold">{noteFor.applicant.name}</h2>
            <p className="text-sm text-muted">{noteFor.posting.title}</p>
            <p className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap border-l-2 border-primary-soft pl-4 text-sm leading-relaxed">
              {noteFor.coverNote}
            </p>
            <div className="mt-6 flex justify-end">
              <Button variant="secondary" className="uppercase" onClick={() => setNoteFor(null)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
