import { useEffect, useId, useRef, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "./Button";

const inputClass =
  "w-full rounded-card border border-border bg-surface px-3 py-2 text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export default function CompanyPicker({
  label = "Company",
  labelClassName = "text-xs font-bold uppercase tracking-widest text-muted",
  value,
  onChange,
  allowAdd = false,
}) {
  const { token } = useAuth();
  const id = useId();
  const boxRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [industry, setIndustry] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Show "Searching..." straight away when the query changes (set during render,
  // not in the effect); the request itself waits for the debounce below.
  const searchKey = `${open}|${query}|${token}`;
  const [lastSearchKey, setLastSearchKey] = useState(searchKey);
  if (lastSearchKey !== searchKey) {
    setLastSearchKey(searchKey);
    if (open) setSearching(true);
  }

  // Search as the user types (waits 250 ms after the last keystroke)
  useEffect(() => {
    if (!open) return;
    let ignore = false;
    const timer = setTimeout(() => {
      apiRequest(`/companies/?search=${encodeURIComponent(query.trim())}&pageSize=8`, { token })
        .then((r) => { if (!ignore) setResults(r.results); })
        .catch((err) => { if (!ignore) setError(err.message); })
        .finally(() => { if (!ignore) setSearching(false); });
    }, 250);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [query, open, token]);

  // Close the list when clicking elsewhere
  useEffect(() => {
    function handleClick(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function select(company) {
    onChange(company);
    setOpen(false);
    setQuery("");
    setAdding(false);
    setIndustry("");
    setError("");
  }

  async function addCompany() {
    setError("");
    setSaving(true);
    try {
      const company = await apiRequest("/companies/", {
        method: "POST",
        token,
        body: { name: query.trim(), industry: industry.trim() || null },
      });
      select(company);
    } catch (err) {
      setError(err.message); // e.g. the 409 "similar company already exists" message
    } finally {
      setSaving(false);
    }
  }

  if (value) {
    return (
      <div className="flex flex-col gap-1">
        <span className={labelClassName}>{label}</span>
        <div className="flex items-center justify-between rounded-card border border-border bg-surface px-3 py-2">
          <span className="truncate">{value.name}</span>
          <button
            type="button"
            className="ml-3 shrink-0 text-sm font-medium text-primary hover:underline"
            onClick={() => onChange(null)}
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="relative flex flex-col gap-1">
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <input
        id={id}
        className={inputClass}
        placeholder="Search companies..."
        autoComplete="off"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setAdding(false);
          setError("");
        }}
      />

      {open && (
        <div className="absolute left-0 right-0 top-full z-10 mt-1 max-h-72 overflow-auto rounded-card border border-border bg-surface shadow-md">
          {results.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => select(c)}
              className="block w-full px-3 py-2 text-left hover:bg-background"
            >
              <span className="font-medium">{c.name}</span>
              {c.industry && <span className="ml-2 text-sm text-muted">{c.industry}</span>}
            </button>
          ))}

          {searching && <p className="px-3 py-2 text-sm text-muted">Searching...</p>}

          {!searching && results.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted">
              {query.trim() ? "No matching company." : "Type to search companies."}
            </p>
          )}

          {allowAdd && !searching && results.length === 0 && query.trim() && (
            <div className="border-t border-border p-3">
              {adding ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm">
                    Add <span className="font-medium">{query.trim()}</span> as a new company?
                  </p>
                  <input
                    className={inputClass}
                    placeholder="Industry (optional)"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button type="button" onClick={addCompany} disabled={saving}>
                      {saving ? "Adding..." : "Add company"}
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setAdding(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="text-sm font-medium text-primary hover:underline"
                  onClick={() => setAdding(true)}
                >
                  + Add "{query.trim()}" as a new company
                </button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="border-t border-border px-3 py-2 text-sm text-error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}