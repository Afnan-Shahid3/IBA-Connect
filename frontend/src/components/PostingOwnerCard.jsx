import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "./Button";
import Card from "./Card";

// IC-19 edit, IC-20 close or delete. Only shown to the alumnus who made the posting.
export default function PostingOwnerCard({ posting, onChange }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isClosed = posting.status === "Closed";

  async function closePosting() {
    setError("");
    setBusy(true);
    try {
      const updated = await apiRequest(`/postings/${posting.id}/close/`, { method: "PATCH", token });
      onChange(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deletePosting() {
    setError("");
    setBusy(true);
    try {
      await apiRequest(`/postings/${posting.id}/`, { method: "DELETE", token });
      navigate("/postings");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Card className="bg-primary-soft">
      <h2 className="text-base font-bold uppercase tracking-wide">Manage posting</h2>
      <p className="mt-1 text-sm text-muted">
        Status: <span className="font-medium text-text">{posting.status}</span>
      </p>

      {confirmDelete ? (
        <div className="mt-4">
          <p className="text-sm">
            Delete this posting for good? Any applications to it will be deleted too. If you
            just want to stop new applications, close it instead.
          </p>
          <div className="mt-3 flex gap-3">
            <Button variant="danger" onClick={deletePosting} disabled={busy}>
              {busy ? "Deleting..." : "Yes, delete"}
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => navigate(`/postings/${posting.id}/edit`)} disabled={busy}>
            Edit
          </Button>
          {!isClosed && (
            <Button variant="secondary" onClick={closePosting} disabled={busy}>
              {busy ? "Closing..." : "Close posting"}
            </Button>
          )}
          <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={busy}>
            Delete
          </Button>
        </div>
      )}

      {isClosed && !confirmDelete && (
        <p className="mt-3 text-sm text-muted">
          This posting is closed. It no longer shows up in browse, but the record is kept.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-error">
          {error}
        </p>
      )}
    </Card>
  );
}
