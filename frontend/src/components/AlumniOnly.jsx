import { useAuth } from "../auth/AuthContext";

// Wrap any button or link that only alumni should see:
// <AlumniOnly><Link to="/postings/new">Post opportunity</Link></AlumniOnly>
export default function AlumniOnly({ children }) {
  const { isAlumni } = useAuth();
  return isAlumni ? children : null;
}
