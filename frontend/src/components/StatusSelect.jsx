import { useState } from "react";
import { apiRequest } from "../api";
import { isFinal, nextStatuses, statusBadge } from "../applicationStatus";

export default function StatusSelect({ application, token, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const options = nextStatuses(application.status);

  if (options.length === 0) {
    return <span className={statusBadge(application.status)}>{application.status}</span>;
  }

  async function change(e) {
    const status = e.target.value;
    if (isFinal(status) && !window.confirm(`Mark as ${status}? This can't be changed later.`)) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await apiRequest(`/applications/${application.id}/status/`, {
        method: "PATCH",
        body: { status },
        token,
      });
      onUpdated(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <select
        aria-label="Change status"
        value={application.status}
        onChange={change}
        disabled={busy}
        className="rounded-card border border-primary bg-surface px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-primary outline-none hover:bg-primary-soft focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value={application.status}>{application.status}</option>
        {options.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      {error && <p role="alert" className="mt-1 text-xs text-error">{error}</p>}
    </div>
  );
}