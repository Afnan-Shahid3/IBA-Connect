import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "./Button";
import Card from "./Card";
import Select from "./Select";
import Textarea from "./Textarea";

// IC-25 apply to a posting, IC-26 student updates status on Shared postings
const STATUSES = ["Applied", "Interviewing", "Offer", "Rejected"];
const isSafeUrl = (url) => /^https?:\/\//i.test(url || "");
const formatDateTime = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export default function ApplyCard({ posting, canApply, closedMessage }) {
  const { token, user } = useAuth();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [coverNote, setCoverNote] = useState("");
  const [status, setStatus] = useState("Applied");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isReferral = posting.type === "Referral";
  const isOwnPosting = user?.id === posting.createdBy;

  function showApplication(app) {
    setApplication(app);
    if (app) setStatus(app.status);
  }

  // Has this user already applied?
  useEffect(() => {
    let ignore = false;
    apiRequest(`/applications/?posting=${posting.id}`, { token })
      .then((data) => !ignore && showApplication(data.results[0] ?? null))
      .catch(() => {}) // the card still works without it
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [posting.id, token]);

  async function apply() {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const app = await apiRequest(`/postings/${posting.id}/apply/`, {
        method: "POST",
        token,
        body: isReferral ? { coverNote } : {},
      });
      showApplication(app);
      setSuccess(isReferral ? "Application sent." : "Application recorded.");
    } catch (err) {
      setError(err.message);
      if (err.status === 409) {
        // Already applied (another tab, double click): load it
        apiRequest(`/applications/?posting=${posting.id}`, { token })
          .then((data) => showApplication(data.results[0] ?? null))
          .catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  }

  function applyExternally() {
    // Open the tab first so the browser doesn't block it as a pop-up
    window.open(posting.externalUrl, "_blank", "noopener,noreferrer");
    if (!application) apply();
  }

  async function saveStatus() {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const app = await apiRequest(`/applications/${application.id}/`, {
        method: "PATCH",
        token,
        body: { status },
      });
      showApplication(app);
      setSuccess("Status updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-t-4 border-t-primary">
      <h2 className="text-base font-bold uppercase tracking-wide">Apply</h2>

      {success && <p role="status" className="mt-3 text-sm text-success">{success}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}

      {loading ? (
        <p className="mt-3 text-sm text-muted">Loading...</p>
      ) : isOwnPosting ? (
        <p className="mt-3 text-sm text-muted">This is your posting.</p>
      ) : application ? (
        <>
          <p className="mt-3 text-sm text-muted">
            You applied on {formatDateTime(application.appliedAt)}.
          </p>

          {application.trackedBy === "student" ? (
            <>
              <Select
                label="Your application status"
                className="mt-4"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={busy}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Button
                className="mt-3 w-full"
                onClick={saveStatus}
                disabled={busy || status === application.status}
              >
                {busy ? "Saving..." : "Save status"}
              </Button>
              <p className="mt-2 text-xs text-muted">
                Last updated {formatDateTime(application.statusUpdatedAt)}
              </p>
              {isSafeUrl(posting.externalUrl) && (
                <Button variant="secondary" className="mt-3 w-full" onClick={applyExternally}>
                  Open company site again
                </Button>
              )}
            </>
          ) : (
            <>
              <p className="mt-4 text-sm">
                Status:{" "}
                <span className="ml-1 inline-block rounded-card bg-primary-soft px-2 py-0.5 text-xs font-bold uppercase tracking-widest text-primary">
                  {application.status}
                </span>
              </p>
              <p className="mt-2 text-xs text-muted">
                The alumnus who posted this updates your status.
              </p>
            </>
          )}
        </>
      ) : !canApply ? (
        <p className="mt-3 text-sm text-muted">{closedMessage}</p>
      ) : isReferral ? (
        <>
          <p className="mt-3 text-sm text-muted">
            Send an application to the alumnus who posted this. A cover note is optional.
          </p>
          <Textarea
            label="Cover note (optional)"
            className="mt-4"
            rows={4}
            maxLength={1000}
            value={coverNote}
            onChange={(e) => setCoverNote(e.target.value)}
            disabled={busy}
          />
          <p className="mt-1 text-right text-xs text-muted">{coverNote.length}/1000</p>
          <Button className="mt-2 w-full uppercase" onClick={apply} disabled={busy}>
            {busy ? "Applying..." : "Apply"}
          </Button>
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted">
            This role is applied for on the company's own site. It opens in a new tab, and
            the application is added to your tracker.
          </p>
          <Button
            className="mt-4 w-full uppercase"
            disabled={busy || !isSafeUrl(posting.externalUrl)}
            onClick={applyExternally}
          >
            Apply on external site
          </Button>
        </>
      )}
    </Card>
  );
}
