import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Select from "../components/Select";

// IC-27: the alumnus updates applicant status on their own Referral postings.
const PAGE_SIZE = 10;
const FORWARD = ["Applied", "Interviewing", "Offer"];
const TERMINAL = ["Offer", "Rejected"];

const badge =
  "inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide";

// Same rules as the backend: forward only, Rejected from any open stage.
function nextStatuses(current) {
  if (TERMINAL.includes(current)) return [];
  return [...FORWARD.slice(FORWARD.indexOf(current) + 1), "Rejected"];
}

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ApplicationRow({ application, token, onUpdated }) {
  const options = nextStatuses(application.status);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showNote, setShowNote] = useState(false);

  async function save() {
    setBusy(true);
    setError("");
    try {
      const updated = await apiRequest(`/applications/${application.id}/status/`, {
        method: "PATCH",
        body: { status: choice },
        token,
      });
      setChoice("");
      onUpdated(application.id, updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const { applicant, posting } = application;

  return (
    <tr className="border-b border-border align-top last:border-b-0">
      <td className="px-4 py-4">
        <p className="font-semibold">{applicant.name}</p>
        <p className="text-sm text-muted">{applicant.email}</p>
        <p className="text-sm text-muted">
          {[applicant.program, applicant.graduationYear].filter(Boolean).join(" · ")}
        </p>
      </td>
      <td className="px-4 py-4">
        <p className="font-medium">{posting.title}</p>
        <p className="text-sm text-muted">{posting.company}</p>
      </td>
      <td className="px-4 py-4 text-sm">{formatDate(application.appliedAt)}</td>
      <td className="px-4 py-4 text-sm">
        {application.coverNote ? (
          <>
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => setShowNote((v) => !v)}
            >
              {showNote ? "Hide note" : "View note"}
            </button>
            {showNote && (
              <p className="mt-2 max-w-xs whitespace-pre-wrap text-muted">{application.coverNote}</p>
            )}
          </>
        ) : (
          <span className="text-muted">—</span>
        )}
      </td>
      <td className="px-4 py-4">
        <span className={badge}>{application.status}</span>
      </td>
      <td className="px-4 py-4">
        {options.length === 0 ? (
          <span className="text-sm text-muted">Final</span>
        ) : (
          <div className="flex items-end gap-2">
            <Select
              aria-label={`New status for ${applicant.name}`}
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              disabled={busy}
            >
              <option value="">Change to...</option>
              {options.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
            <Button onClick={save} disabled={!choice || busy}>
              {busy ? "Saving..." : "Update"}
            </Button>
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
      </td>
    </tr>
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

  // Referral postings for the filter dropdown
  useEffect(() => {
    apiRequest(`/postings/mine/?type=Referral&pageSize=50`, { token })
      .then((result) => setPostings(result.results))
      .catch(() => setPostings([]));
  }, [token]);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");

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

  function handleUpdated(id, updated) {
    setData((current) => ({
      ...current,
      results: current.results.map((a) =>
        a.id === id
          ? { ...a, status: updated.status, statusUpdatedAt: updated.statusUpdatedAt }
          : a
      ),
    }));
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage applications</h1>
          <p className="mt-1 text-sm text-muted">
            Applicants to your Referral postings. Status only moves forward; Offer and Rejected are final.
          </p>
        </div>
        <Select
          label="Posting"
          value={postingId}
          onChange={(e) => changePosting(e.target.value)}
          className="w-72"
        >
          <option value="">All Referral postings</option>
          {postings.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </Select>
      </div>

      {loading && <p className="mt-6 text-muted">Loading applications...</p>}
      {!loading && error && <p role="alert" className="mt-6 text-error">{error}</p>}

      {!loading && !error && data && data.results.length === 0 && (
        <p className="mt-6 text-muted">No applications yet.</p>
      )}

      {!loading && !error && data && data.results.length > 0 && (
        <>
          <div className="mt-6 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left">
              <thead className="border-b border-border text-xs font-semibold uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Posting</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3">Cover note</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Update</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((a) => (
                  <ApplicationRow key={a.id} application={a} token={token} onUpdated={handleUpdated} />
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
