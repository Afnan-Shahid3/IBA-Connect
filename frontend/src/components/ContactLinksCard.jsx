import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "./Button";
import Card from "./Card";
import Input from "./Input";

// IC-34 alumni opt in to share contact links, IC-35 edit or remove them.
// Shown on the Profile page for alumni only.
const EMPTY = { contactVisible: false, whatsapp: "", linkedinUrl: "" };

export default function ContactLinksCard() {
  const { token } = useAuth();
  const [saved, setSaved] = useState(EMPTY);
  const [form, setForm] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function show(contact, keepTyping = false) {
    setSaved(contact);
    if (!keepTyping) setForm(contact);
  }

  useEffect(() => {
    apiRequest("/profile/contact/", { token })
      .then(show)
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true));
  }, [token]);

  async function send(method, body, keepTyping = false) {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const data = await apiRequest("/profile/contact/", { method, token, body });
      show(data.contact, keepTyping);
      setSuccess(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmRemove(false);
    }
  }

  const linksChanged =
    form.whatsapp !== saved.whatsapp || form.linkedinUrl !== saved.linkedinUrl;
  const hasSavedLink = Boolean(saved.whatsapp || saved.linkedinUrl);

  function saveLinks(e) {
    e.preventDefault();
    send("PATCH", { whatsapp: form.whatsapp.trim(), linkedinUrl: form.linkedinUrl.trim() });
  }

  function toggleSharing() {
    if (saved.contactVisible) {
      // Turning sharing off only hides the links: unsaved edits stay in the form, unsaved
      send("PATCH", { contactVisible: false }, true);
      return;
    }
    // Turning sharing on also saves the typed links, so "type a link, then turn on
    // sharing" works in one go (the alumnus is choosing to share what they typed)
    send("PATCH", {
      contactVisible: true,
      whatsapp: form.whatsapp.trim(),
      linkedinUrl: form.linkedinUrl.trim(),
    });
  }

  return (
    <Card className="mx-auto mt-6 w-full max-w-lg">
      <form onSubmit={saveLinks} className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-bold uppercase tracking-wide">Contact links</h2>
          <p className="mt-1 text-sm text-muted">
            Let IBA students reach you on WhatsApp or LinkedIn. Only logged in users see your
            links, and only while sharing is on.
          </p>
        </div>

        {success && <p role="status" className="text-sm text-success">{success}</p>}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}

        <div className="flex items-center justify-between gap-4 rounded-card border border-border px-4 py-3">
          <div>
            <p className="font-medium">
              Sharing is {saved.contactVisible ? "on" : "off"}
            </p>
            <p className="text-sm text-muted">
              {saved.contactVisible
                ? "Students can see your links."
                : "Your links are hidden from everyone."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={saved.contactVisible}
            aria-label="Share my contact links"
            onClick={toggleSharing}
            disabled={!loaded || busy}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
              saved.contactVisible ? "bg-primary" : "bg-border"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                saved.contactVisible ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        <Input
          label="WhatsApp number"
          placeholder="+92 300 1234567"
          value={form.whatsapp}
          onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
          disabled={!loaded || busy}
          maxLength={100}
        />
        <Input
          label="LinkedIn profile"
          placeholder="https://www.linkedin.com/in/your-name"
          value={form.linkedinUrl}
          onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
          disabled={!loaded || busy}
          maxLength={200}
        />
        <p className="-mt-2 text-xs text-muted">Leave a field empty to remove that link.</p>

        <Button type="submit" className="w-full" disabled={!loaded || busy || !linksChanged}>
          {busy ? "Saving..." : "Save links"}
        </Button>

        {hasSavedLink &&
          (confirmRemove ? (
            <div className="flex items-center gap-3 rounded-card border border-error px-4 py-3">
              <p className="flex-1 text-sm">Remove both links and turn sharing off?</p>
              <Button variant="secondary" onClick={() => setConfirmRemove(false)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => send("DELETE")} disabled={busy}>
                Remove
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              disabled={busy}
              className="self-start text-sm font-medium text-error hover:underline"
            >
              Remove all links
            </button>
          ))}
      </form>
    </Card>
  );
}
