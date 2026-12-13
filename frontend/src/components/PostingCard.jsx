import { Link } from "react-router-dom";
import TypeBadge from "./TypeBadge";

const ROLE_LABELS = { internship: "Internship", fulltime: "Full-time" };

// One row on Browse postings (wireframe page 6). The image area shows the
// company initial: on IBA red for Referral postings, on a light tint for Shared.
export default function PostingCard({ posting }) {
  const referral = posting.type === "Referral";
  const initial = posting.company.name.charAt(0).toUpperCase();

  return (
    <article className="group flex items-center gap-5 rounded-card border border-border bg-surface p-4 transition-colors hover:border-primary sm:p-5">
      <div
        aria-hidden="true"
        className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-card font-serif text-3xl font-bold ${
          referral ? "bg-primary text-white" : "border border-border bg-primary-soft text-primary"
        }`}
      >
        {initial}
      </div>

      <div className="min-w-0 flex-1">
        <TypeBadge type={posting.type} />
        <h2 className="mt-1.5 truncate text-lg font-semibold">{posting.title}</h2>
        <p className="truncate text-sm">
          <span className="font-semibold text-text">{posting.company.name}</span>
          <span className="text-muted"> · {ROLE_LABELS[posting.roleType] ?? posting.roleType}</span>
        </p>
        <p className="mt-0.5 truncate text-sm text-muted">{posting.description}</p>
      </div>

      <Link
        to={`/postings/${posting.id}`}
        className="shrink-0 rounded-card border border-primary px-4 py-2 text-sm font-semibold uppercase tracking-wide text-primary transition-colors hover:bg-primary hover:text-white"
      >
        View<span className="sr-only"> {posting.title}</span>
      </Link>
    </article>
  );
}
