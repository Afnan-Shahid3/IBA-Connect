import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import ApplyCard from "../components/ApplyCard";
import PostingOwnerCard from "../components/PostingOwnerCard";
import AlumniContactLinks from "../components/AlumniContactLinks";
import TypeBadge from "../components/TypeBadge";

const ROLE_LABELS = { internship: "Internship", fulltime: "Full-time" };

const formatDate = (date) => date.split("-").reverse().join("/"); // DD/MM/YYYY
const isSafeUrl = (url) => /^https?:\/\//i.test(url || "");

// Company initial or person initial. "red" = IBA red, "soft" = light red tint.
function InitialTile({ text, tone = "soft", className = "" }) {
  const look =
    tone === "red" ? "bg-primary text-white" : "border border-border bg-primary-soft text-primary";
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center font-serif font-bold ${look} ${className}`}
    >
      {(text || "?").charAt(0).toUpperCase()}
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-bold uppercase">
      <span aria-hidden="true" className="h-5 w-1 bg-primary" />
      {children}
    </h2>
  );
}

const cardTitle = "text-base font-bold uppercase tracking-wide";

// IC-34: the poster's WhatsApp and LinkedIn, only when they opted in to sharing.
// The API already sends null for hidden links; contactVisible is checked as well.
function ContactLinks({ profile }) {
  if (!profile?.contactVisible) return null;
  return <AlumniContactLinks {...profile} className="mt-4 flex-col" />;
}

export default function PostingDetailPage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [posting, setPosting] = useState(null);
  const [poster, setPoster] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Reset to "loading" when what we fetch changes (done during render, not in the effect)
  const fetchKey = `${id}|${token}`;
  const [loadedKey, setLoadedKey] = useState(fetchKey);
  if (loadedKey !== fetchKey) {
    setLoadedKey(fetchKey);
    setLoading(true);
    setError("");
    setPoster(null);
  }

  useEffect(() => {
    let ignore = false;

    apiRequest(`/postings/${id}/`, { token })
      .then((result) => {
        if (ignore) return;
        setPosting(result);
        // The poster card is a bonus: if this fails, the page still works
        apiRequest(`/users/${result.createdBy}/`, { token })
          .then((user) => !ignore && setPoster(user))
          .catch(() => {});
      })
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [id, token]);

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-muted">Loading posting...</p>
      </main>
    );
  }

  if (error || !posting) {
    return (
      <main className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-10">
        <p role="alert" className="text-error">{error || "Posting not found."}</p>
        <Button variant="secondary" onClick={() => navigate("/postings")}>
          Back to browse
        </Button>
      </main>
    );
  }

  const isReferral = posting.type === "Referral";
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
  const isClosed = posting.status === "Closed";
  const deadlinePassed = isReferral && posting.deadline && posting.deadline < today;
  const canApply = !isClosed && !deadlinePassed;
  const isOwner = user?.id === posting.createdBy;

  return (
    <main className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-10 lg:grid-cols-[1fr_22rem] lg:px-10">
      <article className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={posting.type} />
          {isClosed && (
            <span className="inline-block rounded-card border border-muted px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-muted">
              Closed
            </span>
          )}
        </div>
        <h1 className="mt-3 text-3xl font-bold uppercase leading-tight md:text-4xl">{posting.title}</h1>
        <div aria-hidden="true" className="mt-4 h-1 w-16 bg-primary" />
        <p className="mt-4 text-lg">
          <span className="font-semibold">{posting.company.name}</span>
          <span className="text-muted"> · {ROLE_LABELS[posting.roleType] ?? posting.roleType}</span>
        </p>

        {isReferral && posting.deadline && (
          <p className="mt-2 text-sm font-bold uppercase tracking-widest text-muted">
            Deadline:{" "}
            <span className={deadlinePassed ? "text-error" : "text-text"}>
              {formatDate(posting.deadline)}
            </span>
          </p>
        )}

        {/* The wireframe's image area: the company name, red for Referral, tinted for Shared */}
        <div
          className={`mt-8 flex h-56 flex-col justify-end rounded-card p-8 ${
            isReferral ? "bg-primary text-white" : "border border-border bg-primary-soft text-primary"
          }`}
        >
          <p className={`text-xs font-bold uppercase tracking-[0.25em] ${isReferral ? "text-white/80" : "text-primary/80"}`}>
            {isReferral ? "Alumni referral" : "Shared opportunity"}
          </p>
          <p className="mt-1 font-serif text-4xl font-bold">{posting.company.name}</p>
        </div>

        <section className="mt-10">
          <SectionTitle>Description</SectionTitle>
          <p className="mt-3 whitespace-pre-line leading-relaxed">{posting.description}</p>
        </section>

        {isReferral ? (
          posting.requirements && (
            <section className="mt-10">
              <SectionTitle>Requirements</SectionTitle>
              <p className="mt-3 whitespace-pre-line leading-relaxed">{posting.requirements}</p>
            </section>
          )
        ) : (
          <section className="mt-10">
            <SectionTitle>External link</SectionTitle>
            {isSafeUrl(posting.externalUrl) ? (
              <a
                href={posting.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block break-all font-semibold text-primary hover:underline"
              >
                {posting.externalUrl}
              </a>
            ) : (
              <p className="mt-3 text-muted">No link provided.</p>
            )}
          </section>
        )}
      </article>

      <aside className="flex flex-col gap-5">
        {isOwner && <PostingOwnerCard posting={posting} onChange={setPosting} />}

        <ApplyCard
          posting={posting}
          canApply={canApply}
          closedMessage={
            isClosed ? "This posting is closed." : "The deadline for this posting has passed."
          }
        />

        <Card>
          <h2 className={cardTitle}>Posted by</h2>
          <div className="mt-4 flex items-center gap-3">
            <InitialTile text={poster?.name} className="h-14 w-14 rounded-full text-xl" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{poster?.name ?? "Alumnus"}</p>
              {poster && (
                <p className="truncate text-sm text-muted">
                  {poster.program} · Class of {poster.graduationYear}
                </p>
              )}
            </div>
          </div>
          <ContactLinks profile={poster?.alumniProfile} />
          <Button
            variant="secondary"
            className="mt-5 uppercase"
            onClick={() => navigate(`/users/${posting.createdBy}`)}
          >
            View profile
          </Button>
        </Card>

        <Card>
          <h2 className={cardTitle}>Company</h2>
          <div className="mt-4 flex items-center gap-3">
            <InitialTile
              text={posting.company.name}
              tone="red"
              className="h-14 w-14 rounded-card text-xl"
            />
            <div className="min-w-0">
              <p className="truncate font-semibold">{posting.company.name}</p>
              {posting.company.industry && (
                <p className="truncate text-sm text-muted">{posting.company.industry}</p>
              )}
            </div>
          </div>
          <Button
            variant="secondary"
            className="mt-5 uppercase"
            onClick={() => navigate(`/companies/${posting.company.id}`)}
          >
            View company
          </Button>
        </Card>
      </aside>
    </main>
  );
}
