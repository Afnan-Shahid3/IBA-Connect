import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import PostingCard from "../components/PostingCard";
import CompanyPicker from "../components/CompanyPicker";

const PAGE_SIZE = 10;

const selectClass =
  "w-full rounded-card border border-border bg-surface px-3 py-2 text-text outline-none focus:border-primary";

function FilterField({ label, children }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-wide text-text">{label}</span>
      {children}
    </label>
  );
}

export default function BrowsePostingsPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const company = searchParams.get("company") || "";
  const companyName = searchParams.get("companyName") || "";
  const roleType = searchParams.get("roleType") || "";
  const type = searchParams.get("type") || "";
  const page = Number(searchParams.get("page") || 1);

  // Values in the form; they only reach the URL when Search is clicked
  // (reset during render when the URL filters change, not in an effect)
  const [draft, setDraft] = useState({ company, companyName, roleType, type });
  const filtersKey = [company, companyName, roleType, type].join("|");
  const [draftKey, setDraftKey] = useState(filtersKey);
  if (draftKey !== filtersKey) {
    setDraftKey(filtersKey);
    setDraft({ company, companyName, roleType, type });
  }

  // Reset to "loading" when what we fetch changes (done during render, not in the effect)
  const fetchKey = `${token}|${company}|${roleType}|${type}|${page}`;
  const [loadedKey, setLoadedKey] = useState(fetchKey);
  if (loadedKey !== fetchKey) {
    setLoadedKey(fetchKey);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let ignore = false;

    const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (company) query.set("company", company);
    if (roleType) query.set("roleType", roleType);
    if (type) query.set("type", type);

    apiRequest(`/postings/?${query}`, { token })
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [token, company, roleType, type, page]);

  function applyFilters(e) {
    e.preventDefault();
    const next = new URLSearchParams();
    Object.entries(draft).forEach(([key, value]) => value && next.set(key, value));
    setSearchParams(next); // no page param, so we start at page 1
  }

  function goToPage(n) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(n));
    setSearchParams(next);
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (n) => Math.abs(n - page) <= 2
  );

  return (
    <>
      <section className="border-b border-border bg-surface">
        <form onSubmit={applyFilters} className="mx-auto max-w-5xl px-4 py-8">
          <h1 className="text-2xl font-bold">Browse postings</h1>
          <div className="mt-5 grid items-end gap-4 md:grid-cols-[1fr_1fr_1fr_auto]">
            <CompanyPicker
              label="Company"
              labelClassName="text-xs font-semibold uppercase tracking-wide text-text"
              value={draft.company ? { id: draft.company, name: draft.companyName } : null}
              onChange={(c) =>
                setDraft({ ...draft, company: c?.id ?? "", companyName: c?.name ?? "" })
              }
            />

            <FilterField label="Role type">
              <select
                className={selectClass}
                value={draft.roleType}
                onChange={(e) => setDraft({ ...draft, roleType: e.target.value })}
              >
                <option value="">All roles</option>
                <option value="internship">Internship</option>
                <option value="fulltime">Full-time</option>
              </select>
            </FilterField>

            <FilterField label="Posting type">
              <select
                className={selectClass}
                value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value })}
              >
                <option value="">All types</option>
                <option value="Referral">Referral</option>
                <option value="Shared">Shared</option>
              </select>
            </FilterField>

            <Button type="submit">Search</Button>
          </div>
        </form>
      </section>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {loading && <p className="text-muted">Loading postings...</p>}

        {!loading && error && <p role="alert" className="text-error">{error}</p>}

        {!loading && !error && data && data.results.length === 0 && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-muted">No postings match your filters.</p>
            <Button variant="secondary" onClick={() => setSearchParams({})}>
              Clear filters
            </Button>
          </div>
        )}

        {!loading && !error && data && data.results.length > 0 && (
          <>
            <div className="flex flex-col gap-4">
              {data.results.map((posting) => (
                <PostingCard key={posting.id} posting={posting} />
              ))}
            </div>

            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4">
              <Button variant="secondary" disabled={!data.previous} onClick={() => goToPage(page - 1)}>
                Prev
              </Button>
              <div className="flex gap-3 text-sm">
                {pageNumbers.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => goToPage(n)}
                    aria-current={n === page ? "page" : undefined}
                    className={n === page ? "font-bold text-primary" : "text-muted hover:text-text"}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <Button variant="secondary" disabled={!data.next} onClick={() => goToPage(page + 1)}>
                Next
              </Button>
            </nav>
          </>
        )}
      </main>
    </>
  );
}