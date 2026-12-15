import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../auth/AuthContext";
import AlumniContactLinks from "../components/AlumniContactLinks";
import { hasContactLinks } from "../contactLinks";

// IC-37: someone's public profile. Logged in users see an alumnus's contact
// links when the alumnus opted in to sharing. The route is behind ProtectedRoute
// and the API answers 401 without a token, so logged out visitors never see them.
export default function PublicProfilePage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  // Keyed by id, so moving to another profile shows "Loading" without resetting state in the effect
  const [result, setResult] = useState({ id: null, person: null, error: "" });

  useEffect(() => {
    let ignore = false;
    apiRequest(`/users/${id}/`, { token })
      .then((person) => !ignore && setResult({ id, person, error: "" }))
      .catch((err) => {
        if (ignore) return;
        const error = err.status === 404 ? "Profile not found." : err.message;
        setResult({ id, person: null, error });
      });
    return () => {
      ignore = true;
    };
  }, [id, token]);

  if (result.id !== id) {
    return <main className="px-4 py-16 text-center text-muted">Loading profile...</main>;
  }
  const { person, error } = result;
  if (error || !person) {
    return (
      <main className="px-4 py-16 text-center">
        <p role="alert" className="text-error">{error || "Profile not found."}</p>
      </main>
    );
  }

  const alumni = person.alumniProfile;
  const employer = alumni?.currentEmployer;
  const sharing = alumni?.contactVisible && hasContactLinks(alumni);
  const isMe = user?.id === person.id;

  return (
    <main className="px-4 py-16 md:py-20">
      <div className="mx-auto w-full max-w-lg overflow-hidden rounded-card border border-border bg-surface">
        <div className="flex items-center gap-4 bg-primary px-6 py-6 text-white">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white font-serif text-3xl font-bold text-primary"
          >
            {(person.name || "?").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold">{person.name}</h1>
            <p className="text-sm text-white/80">
              {person.role} · {person.program}
              {person.graduationYear ? ` · Class of ${person.graduationYear}` : ""}
            </p>
          </div>
        </div>

        <div className="p-6">
        {employer && (
          <p className="text-sm">
            Works at{" "}
            <Link to={`/companies/${employer.id}`} className="font-medium text-primary hover:underline">
              {employer.name}
            </Link>
          </p>
        )}

        {alumni && (
          <section className={employer ? "mt-6 border-t border-border pt-6" : ""}>
            <h2 className="text-base font-bold uppercase tracking-wide">Contact</h2>
            {sharing ? (
              <>
                <AlumniContactLinks {...alumni} className="mt-3 flex-col" />
                <p className="mt-3 text-xs text-muted">Links open in a new tab.</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">
                {person.name} hasn't shared contact links.
              </p>
            )}
            {isMe && (
              <p className="mt-3 text-sm">
                <Link to="/profile" className="font-medium text-primary hover:underline">
                  Manage your contact links
                </Link>
              </p>
            )}
          </section>
        )}
        {!employer && !alumni && (
          <p className="text-sm text-muted">IBA Connect {person.role}.</p>
        )}
        </div>
      </div>
    </main>
  );
}
