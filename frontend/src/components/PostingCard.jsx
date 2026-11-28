import { useNavigate } from "react-router-dom";
import Button from "./Button";
import Card from "./Card";

const ROLE_LABELS = { internship: "Internship", fulltime: "Full-time" };

export default function PostingCard({ posting }) {
  const navigate = useNavigate();
  const initial = posting.company.name.charAt(0).toUpperCase();

  return (
    <Card className="flex items-center gap-5">
      <div
        aria-hidden="true"
        className="flex h-20 w-20 shrink-0 items-center justify-center rounded-card border border-border bg-background text-2xl font-bold text-muted"
      >
        {initial}
      </div>

      <div className="min-w-0 flex-1">
        <span className="inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
          {posting.type}
        </span>
        <h2 className="mt-1 truncate text-lg font-semibold">{posting.title}</h2>
        <p className="truncate text-sm text-muted">
          {posting.company.name} · {ROLE_LABELS[posting.roleType] ?? posting.roleType}
        </p>
        <p className="truncate text-sm text-muted">{posting.description}</p>
      </div>

      <Button variant="secondary" onClick={() => navigate(`/postings/${posting.id}`)}>
        View
      </Button>
    </Card>
  );
}