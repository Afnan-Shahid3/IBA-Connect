import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import Card from "../components/Card";
import ApplyCard from "../components/ApplyCard";
import PostingOwnerCard from "../components/PostingOwnerCard";

const ROLE_LABELS = { internship: "Internship", fulltime: "Full-time" };

const formatDate = (date) => date.split("-").reverse().join("/"); // DD/MM/YYYY
const isSafeUrl = (url) => /^https?:\/\//i.test(url || "");

function InitialTile({ text, className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center border border-border bg-background font-bold text-muted ${className}`}
    >
      {(text || "?").charAt(0).toUpperCase()}
    </div>
  );
}

// IC-34: the poster's WhatsApp and LinkedIn, only when they opted in to sharing.
// The API already sends null for hidden links; contactVisible is checked as well.
function ContactLinks({ profile }) {
  if (!profile?.contactVisible) return null;
  const { whatsapp, linkedinUrl } = profile;
  if (!whatsapp && !isSafeUrl(linkedinUrl)) return null;
  return (
    <div className="mt-4 flex flex-col gap-1 text-sm">
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary hover:underline"
        >
          WhatsApp: {whatsapp}
        </a>
      )}
      {isSafeUrl(linkedinUrl) && (
        <a
          href={linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate font-medium text-primary hover:underline"
        >
          LinkedIn profile
        </a>
      )}
    </div>
  );
}

export default function PostingDetailPage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [posting, setPosting] = useState(null);
  const [poster, setPoster] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");
    setPoster(null);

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
    <main className="mx-auto grid w-full max-w-[1600px] gap-8 px-6 py-10 lg:grid-cols-[1fr_24rem] lg:px-16">
      <article>
        <span className="inline-block rounded border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
          {posting.type}
        </span>
        <h1 className="mt-2 text-3xl font-bold">{posting.title}</h1>
        <p className="mt-1 text-muted">
          {posting.company.name} · {ROLE_LABELS[posting.roleType] ?? posting.roleType}
        </p>

        {isReferral && posting.deadline && (
          <p className="mt-4 text-sm font-semibold uppercase tracking-wide">
            Deadline:{" "}
            <span className="font-normal normal-case">{formatDate(posting.deadline)}</span>
          </p>
        )}

        <InitialTile
          text={posting.company.name}
          className="mt-6 h-56 w-full rounded-card text-6xl"
        />

        <section className="mt-8">
          <h2 className="text-lg font-bold">Description</h2>
          <p className="mt-2 whitespace-pre-line">{posting.description}</p>
        </section>

        {isReferral ? (
          posting.requirements && (
            <section className="mt-8">
              <h2 className="text-lg font-bold">Requirements</h2>
              <p className="mt-2 whitespace-pre-line">{posting.requirements}</p>
            </section>
          )
        ) : (
          <section className="mt-8">
            <h2 className="text-lg font-bold">External link</h2>
            {isSafeUrl(posting.externalUrl) ? (
              <a
                href={posting.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block break-all text-primary hover:underline"
              >
                {posting.externalUrl}
              </a>
            ) : (
              <p className="mt-2 text-muted">No link provided.</p>
            )}
          </section>
        )}
      </article>

      <aside className="flex flex-col gap-4">
        {isOwner && <PostingOwnerCard posting={posting} onChange={setPosting} />}

        <ApplyCard
          posting={posting}
          canApply={canApply}
          closedMessage={
            isClosed ? "This posting is closed." : "The deadline for this posting has passed."
          }
        />

        <Card>
          <h2 className="text-lg font-bold">Posted by</h2>
          <div className="mt-4 flex items-center gap-3">
            <InitialTile text={poster?.name} className="h-14 w-14 rounded-full text-lg" />
            <div className="min-w-0">
              <p className="truncate font-medium">{poster?.name ?? "Alumnus"}</p>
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
            className="mt-4"
            onClick={() => navigate(`/users/${posting.createdBy}`)}
          >
            View profile
          </Button>
        </Card>

        <Card>
          <h2 className="text-lg font-bold">Company</h2>
          <div className="mt-4 flex items-center gap-3">
            <InitialTile text={posting.company.name} className="h-14 w-14 rounded-card text-lg" />
            <div className="min-w-0">
              <p className="truncate font-medium">{posting.company.name}</p>
              {posting.company.industry && (
                <p className="truncate text-sm text-muted">{posting.company.industry}</p>
              )}
            </div>
          </div>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => navigate(`/companies/${posting.company.id}`)}
          >
            View company
          </Button>
        </Card>
      </aside>
    </main>
  );
}