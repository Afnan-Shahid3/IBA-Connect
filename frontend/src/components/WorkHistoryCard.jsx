import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "./Button";
import Card from "./Card";
import CompanyPicker from "./CompanyPicker";
import Input from "./Input";

// IC-36: alumni add the companies they work or worked at, and choose whether
// to appear on those company pages (off by default). Profile page, alumni only.
const EMPTY_FORM = { company: null, role: "", isCurrent: false };

export default function WorkHistoryCard() {
  const { token } = useAuth();
  const [listed, setListed] = useState(false);
  const [experiences, setExperiences] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function show(data) {
    setListed(data.listedOnCompanyPages);
    setExperiences(data.experiences);
  }

  useEffect(() => {
    apiRequest("/profile/work/", { token })
      .then(show)
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true));
  }, [token]);

  async function send(path, method, body) {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const data = await apiRequest(path, { method, token, body });
      show(data);
      setSuccess(data.message);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addCompany(e) {
    e.preventDefault();
    if (!form.company) {
      setError("Choose a company.");
      return;
    }
    if (!form.role.trim()) {
      setError("Enter your role at this company.");
      return;
    }
    const ok = await send("/profile/work/", "POST", {
      companyId: form.company.id,
      role: form.role.trim(),
      isCurrent: form.isCurrent,
    });
    if (ok) {
      setForm(EMPTY_FORM);
      setAdding(false);
    }
  }

  const toggleListing = () =>
    send("/profile/work/", "PATCH", { listedOnCompanyPages: !listed });
  const toggleCurrent = (exp) =>
    send(`/profile/work/${exp.id}/`, "PATCH", { isCurrent: !exp.isCurrent });
  const remove = (exp) => send(`/profile/work/${exp.id}/`, "DELETE");

  const canList = experiences.length > 0;

  return (
    <Card className="mx-auto mt-6 w-full max-w-lg">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-bold uppercase tracking-wide">Work history</h2>
          <p className="mt-1 text-sm text-muted">
            Companies you work or worked at. If you choose to, students can find you on those
            company pages with your name, role and graduation year.
          </p>
        </div>

        {success && <p role="status" className="text-sm text-success">{success}</p>}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}

        <div className="flex items-center justify-between gap-4 rounded-card border border-border px-4 py-3">
          <div>
            <p className="font-medium">Show me on company pages</p>
            <p className="text-sm text-muted">
              {listed
                ? "You appear on the pages of the companies below."
                : canList
                  ? "You're hidden from company pages."
                  : "Add a company first."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={listed}
            aria-label="Show me on company pages"
            onClick={toggleListing}
            disabled={!loaded || busy || (!listed && !canList)}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
              listed ? "bg-primary" : "bg-border"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                listed ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        {experiences.length > 0 && (
          <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
            {experiences.map((exp) => (
              <li key={exp.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/companies/${exp.company.id}`}
                    className="block truncate font-medium hover:text-primary hover:underline"
                  >
                    {exp.company.name}
                  </Link>
                  <p className="truncate text-sm text-muted">
                    {exp.role} · {exp.isCurrent ? "Current" : "Former"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCurrent(exp)}
                  disabled={busy}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {exp.isCurrent ? "I left" : "I work here now"}
                </button>
                <button
                  type="button"
                  onClick={() => remove(exp)}
                  disabled={busy}
                  className="text-sm font-medium text-error hover:underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        {adding ? (
          <form onSubmit={addCompany} className="flex flex-col gap-4 rounded-card border border-border p-4">
            <CompanyPicker
              value={form.company}
              onChange={(company) => setForm({ ...form, company })}
              allowAdd
            />
            <Input
              label="Your role there"
              placeholder="e.g. Data Analyst"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              maxLength={100}
              disabled={busy}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isCurrent}
                onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })}
                disabled={busy}
              />
              I currently work here
            </label>
            <div className="flex gap-3">
              <Button type="submit" disabled={busy} className="flex-1">
                {busy ? "Saving..." : "Add company"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setAdding(false);
                  setForm(EMPTY_FORM);
                  setError("");
                }}
                disabled={busy}
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              setAdding(true);
              setSuccess("");
            }}
            disabled={!loaded || busy}
            className="w-full"
          >
            + Add a company
          </Button>
        )}
      </div>
    </Card>
  );
}
