import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AlumniOnly from "./AlumniOnly";
import Button from "./Button";

const linkButton =
  "rounded-card border border-border bg-surface px-4 py-2 text-sm font-medium text-text transition-colors hover:bg-background";

export default function Navbar() {
  const { token, user, logout } = useAuth();

  return (
    <header className="border-b border-border bg-surface">
      <nav className="flex items-center justify-between px-10 py-4">
        <Link to="/" className="text-lg font-bold tracking-wide text-text">
          IBA CONNECT
        </Link>
        <div className="flex items-center gap-3">
          {token ? (
            <>
              <AlumniOnly>
                <Link to="/postings/new" className={linkButton}>Post opportunity</Link>
                <Link to="/postings/mine" className={linkButton}>My postings</Link>
                <Link to="/applications/manage" className={linkButton}>Applications</Link>
              </AlumniOnly>
              <Link to="/applications" className={linkButton}>My applications</Link>
              <Link to="/profile" className="text-sm text-muted hover:text-text">
                {user?.name}
              </Link>
              <Button variant="secondary" onClick={logout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" className={linkButton}>Log in</Link>
              <Link to="/register" className={linkButton}>Register</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}