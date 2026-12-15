import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import AlumniOnly from "../components/AlumniOnly";
import Button from "../components/Button";
import TypeBadge from "../components/TypeBadge";

// Home page after login (wireframe page 5): welcome, latest postings, two shortcuts.
const ROLE_LABELS = { internship: "Internship", fulltime: "Full-time" };

function SectionTitle({ children }) {
  return (
    <div className="text-center">
      <h2 className="text-2xl font-bold uppercase md:text-3xl">{children}</h2>
      <div aria-hidden="true" className="mx-auto mt-3 h-0.5 w-12 bg-primary" />
    </div>
  );
}

function LatestPostingCard({ posting }) {
  const referral = posting.type === "Referral";
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-colors hover:border-primary">
      {/* The wireframe's image area: the company name. Referral postings sit on
          IBA red, Shared ones on a light tint, so the two types read differently. */}
      <div
        className={`flex h-32 flex-col justify-between p-4 ${
          referral ? "bg-primary text-white" : "border-b border-border bg-primary-soft text-primary"
        }`}
      >
        <div className="self-end">
          <TypeBadge type={posting.type} onDark={referral} />
        </div>
        <p className="truncate font-serif text-2xl font-semibold">{posting.company.name}</p>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-semibold leading-snug">{posting.title}</h3>
        <p className="mt-1 text-sm text-muted">
          {ROLE_LABELS[posting.roleType] ?? posting.roleType}
        </p>
        <p className="mt-3 line-clamp-2 flex-1 text-sm text-muted">{posting.description}</p>
        <Link
          to={`/postings/${posting.id}`}
          className="mt-5 self-start text-sm font-semibold uppercase tracking-wide text-primary group-hover:underline"
        >
          View posting →
        </Link>
      </div>
    </article>
  );
}

const icons = {
  applications: (
    <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" />
  ),
  companies: (
    <path d="M4 21V7l6-3v17M10 21V9l10 3v9M3 21h18M7 10h0M7 14h0M14 14h2M14 17h2" />
  ),
};

function ShortcutPanel({ icon, title, text, action, onClick }) {
  return (
    <div className="flex items-center gap-6 px-6 py-10 lg:px-16">
      <div
        aria-hidden="true"
        className="flex h-20 w-20 shrink-0 items-center justify-center rounded-card bg-primary-soft text-primary"
      >
        <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor"
             strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          {icons[icon]}
        </svg>
      </div>
      <div>
        <h2 className="text-xl font-bold uppercase">{title}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
        <Button variant="secondary" className="mt-4 uppercase" onClick={onClick}>
          {action}
        </Button>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [postings, setPostings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    apiRequest("/postings/?pageSize=3", { token })
      .then((result) => !ignore && setPostings(result.results))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [token]);

  const firstName = user?.name?.split(" ")[0];

  return (
    <main>
      {/* Hero */}
      <section className="border-b border-border bg-surface px-6 py-16 text-center lg:px-16 lg:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">
          IBA Karachi · Students &amp; Alumni
        </p>
        <h1 className="mt-4 text-4xl font-bold uppercase md:text-6xl">
          Welcome back{firstName ? `, ${firstName}` : ""}
        </h1>
        <div aria-hidden="true" className="mx-auto mt-6 h-1 w-24 bg-primary" />
        <p className="mx-auto mt-6 max-w-xl text-muted">
          Referrals from IBA alumni, roles shared by the community, and honest company reviews.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button className="uppercase" onClick={() => navigate("/postings")}>
            Browse postings
          </Button>
          <AlumniOnly>
            <Button variant="secondary" className="uppercase" onClick={() => navigate("/postings/new")}>
              Post an opportunity
            </Button>
          </AlumniOnly>
        </div>
      </section>

      {/* Latest postings */}
      <section className="border-b border-border px-6 py-14 lg:px-16">
        <div className="mx-auto w-full max-w-6xl">
          <SectionTitle>Latest postings</SectionTitle>

          {loading && <p className="mt-8 text-center text-muted">Loading postings...</p>}
          {!loading && error && <p role="alert" className="mt-8 text-center text-error">{error}</p>}
          {!loading && !error && postings.length === 0 && (
            <p className="mt-8 text-center text-muted">No postings yet. Check back soon.</p>
          )}

          {!loading && !error && postings.length > 0 && (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {postings.map((p) => (
                <LatestPostingCard key={p.id} posting={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Shortcuts */}
      <section className="grid bg-surface md:grid-cols-2 md:divide-x md:divide-border">
        <ShortcutPanel
          icon="applications"
          title="My applications"
          text="Track every role you've applied to and where it stands."
          action="View all"
          onClick={() => navigate("/applications")}
        />
        <ShortcutPanel
          icon="companies"
          title="Companies"
          text="Rate companies you know and help others decide where to apply."
          action="Write a review"
          onClick={() => navigate("/reviews/new")}
        />
      </section>
    </main>
  );
}
