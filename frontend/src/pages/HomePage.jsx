import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import AlumniOnly from "../components/AlumniOnly";
import Button from "../components/Button";
import Card from "../components/Card";

// Home page after login (wireframe page 5).
const ROLE_LABELS = { internship: "Internship", fulltime: "Full-time" };

const badge =
  "inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide";

function LatestPostingCard({ posting }) {
  const navigate = useNavigate();
  return (
    <Card className="flex h-full flex-col">
      <div
        aria-hidden="true"
        className="flex h-32 items-center justify-center rounded-card border border-border bg-background text-4xl font-bold text-muted"
      >
        {posting.company.name.charAt(0).toUpperCase()}
      </div>
      <span className={`${badge} mt-4 self-start`}>{posting.type}</span>
      <h3 className="mt-2 text-lg font-semibold">{posting.title}</h3>
      <p className="text-sm text-muted">
        {posting.company.name} · {ROLE_LABELS[posting.roleType] ?? posting.roleType}
      </p>
      <p className="mt-2 line-clamp-2 flex-1 text-sm text-muted">{posting.description}</p>
      <Button
        variant="secondary"
        className="mt-4 self-start"
        onClick={() => navigate(`/postings/${posting.id}`)}
      >
        View
      </Button>
    </Card>
  );
}

function ShortcutPanel({ icon, title, text, action, onClick }) {
  return (
    <div className="flex items-center gap-6 px-6 py-8 lg:px-16">
      <div
        aria-hidden="true"
        className="flex h-24 w-28 shrink-0 items-center justify-center rounded-card border border-border bg-background text-3xl"
      >
        {icon}
      </div>
      <div>
        <h2 className="text-lg font-bold uppercase">{title}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
        <Button variant="secondary" className="mt-3" onClick={onClick}>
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
      <section className="border-b border-border px-6 py-16 text-center lg:px-16">
        <h1 className="text-4xl font-bold uppercase md:text-5xl">
          Welcome back{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted">
          Referrals from IBA alumni, roles shared by the community, and honest company reviews.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="secondary" onClick={() => navigate("/postings")}>
            Browse postings
          </Button>
          <AlumniOnly>
            <Button onClick={() => navigate("/postings/new")}>Post an opportunity</Button>
          </AlumniOnly>
        </div>
      </section>

      {/* Latest postings */}
      <section className="mx-auto w-full max-w-[1600px] border-b border-border px-6 py-12 lg:px-16">
        <h2 className="text-center text-2xl font-bold uppercase">Latest postings</h2>

        {loading && <p className="mt-6 text-center text-muted">Loading postings...</p>}
        {!loading && error && <p role="alert" className="mt-6 text-center text-error">{error}</p>}
        {!loading && !error && postings.length === 0 && (
          <p className="mt-6 text-center text-muted">No postings yet. Check back soon.</p>
        )}

        {!loading && !error && postings.length > 0 && (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {postings.map((p) => (
              <LatestPostingCard key={p.id} posting={p} />
            ))}
          </div>
        )}
      </section>

      {/* Shortcuts */}
      <section className="grid md:grid-cols-2 md:divide-x md:divide-border">
        <ShortcutPanel
          icon="📄"
          title="My applications"
          text="Track every role you've applied to and where it stands."
          action="View all"
          onClick={() => navigate("/applications")}
        />
        <ShortcutPanel
          icon="🏢"
          title="Companies"
          text="Rate companies you know and help others decide where to apply."
          action="Write a review"
          onClick={() => navigate("/reviews/new")}
        />
      </section>
    </main>
  );
}