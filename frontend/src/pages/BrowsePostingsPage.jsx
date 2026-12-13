import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import PostingCard from "../components/PostingCard";
import CompanyPicker from "../components/CompanyPicker";

const PAGE_SIZE = 10;

const selectClass =
  "w-full rounded-card border border-border bg-surface px-3 py-2 text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

const labelClass = "text-xs font-bold uppercase tracking-widest text-muted";

function FilterField({ label, children }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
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

  const hasFilters = Boolean(company || roleType || type);
  const firstShown = data ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastShown = data ? Math.min(page * PAGE_SIZE, data.count) : 0;

  return (
    <>
      <section className="border-b border-border bg-surface">
        <form onSubmit={applyFilters} className="mx-auto max-w-5xl px-4 py-10">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Opportunities</p>
          <h1 className="mt-2 text-3xl font-bold uppercase md:text-4xl">Browse postings</h1>
          <div aria-hidden="true" className="mt-4 h-1 w-16 bg-primary" />

          <div className="mt-8 grid items-end gap-4 md:grid-cols-[1fr_1fr_1fr_auto]">
            <CompanyPicker
              label="Company"
              labelClassName={labelClass}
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

            <Button type="submit" className="uppercase">Search</Button>
          </div>
        </form>
      </section>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {!loading && !error && data && data.results.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <p>
              Showing <span className="font-semibold text-text">{firstShown}–{lastShown}</span> of{" "}
              <span className="font-semibold text-text">{data.count}</span>{" "}
              {data.count === 1 ? "posting" : "postings"}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="font-semibold text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {loading && <p className="text-muted">Loading postings...</p>}

        {!loading && error && <p role="alert" className="text-error">{error}</p>}

        {!loading && !error && data && data.results.length === 0 && (
          <div className="rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center">
            <p className="font-serif text-xl font-semibold">No postings match your filters</p>
            <p className="mt-1 text-sm text-muted">Try another company or posting type.</p>
            <Button variant="secondary" className="mt-5 uppercase" onClick={() => setSearchParams({})}>
              Clear filters
            </Button>
          </div>
        )}

        {!loading && !error && data && data.results.length > 0 && (
          <>
            <div className="flex flex-col gap-3">
              {data.results.map((posting) => (
                <PostingCard key={posting.id} posting={posting} />
              ))}
            </div>

            {totalPages > 1 && (
              <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-3">
                <Button
                  variant="secondary"
                  className="uppercase"
                  disabled={!data.previous}
                  onClick={() => goToPage(page - 1)}
                >
                  Prev
                </Button>
                <div className="flex gap-1.5">
                  {pageNumbers.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => goToPage(n)}
                      aria-current={n === page ? "page" : undefined}
                      className={`h-9 w-9 rounded-card text-sm font-semibold transition-colors ${
                        n === page
                          ? "bg-primary text-white"
                          : "text-muted hover:bg-primary-soft hover:text-primary"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <Button
                  variant="secondary"
                  className="uppercase"
                  disabled={!data.next}
                  onClick={() => goToPage(page + 1)}
                >
                  Next
                </Button>
              </nav>
            )}
          </>
        )}
      </main>
    </>
  );
}
