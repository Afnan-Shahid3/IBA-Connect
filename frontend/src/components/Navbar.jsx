import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AlumniOnly from "./AlumniOnly";

// Solid IBA red bar, white text. The active page gets a white underline.
const navLink = ({ isActive }) =>
  `border-b-2 py-1 text-sm font-semibold tracking-wide transition-colors ${
    isActive
      ? "border-white text-white"
      : "border-transparent text-white/80 hover:border-white/60 hover:text-white"
  }`;

const outlineButton =
  "rounded-card border border-white/70 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-primary";

export default function Navbar() {
  const { token, user, logout } = useAuth();

  return (
    <header className="bg-primary text-white">
      {/* Three columns on desktop: logo | links | account. The middle column is centred on the page. */}
      <nav className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-10">
        <Link to="/" className="justify-self-start font-serif text-xl font-bold tracking-wide text-white">
          IBA <span className="font-normal">Connect</span>
        </Link>

        {token ? (
          <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <NavLink to="/" end className={navLink}>Home</NavLink>
              <NavLink to="/postings" end className={navLink}>Browse</NavLink>
              <NavLink to="/applications" end className={navLink}>My applications</NavLink>
              <AlumniOnly>
                <NavLink to="/postings/mine" className={navLink}>My postings</NavLink>
                <NavLink to="/applications/manage" className={navLink}>Applicants</NavLink>
              </AlumniOnly>
              <NavLink to="/reviews/mine" className={navLink}>My reviews</NavLink>
            </div>
            <div className="flex items-center gap-4 justify-self-end">
              <AlumniOnly>
                <Link
                  to="/postings/new"
                  className="rounded-card bg-white px-4 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft"
                >
                  Post opportunity
                </Link>
              </AlumniOnly>
              <NavLink to="/profile" className={navLink}>{user?.name ?? "Profile"}</NavLink>
              <button type="button" onClick={logout} className={outlineButton}>
                Log out
              </button>
            </div>
          </>
        ) : (
          <div className="col-start-3 flex items-center gap-3 justify-self-end">
            <Link to="/login" className={outlineButton}>Log in</Link>
            <Link
              to="/register"
              className="rounded-card bg-white px-4 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft"
            >
              Register
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
