// The API sends the role as "Student" or "Alumni".
export const ROLES = { STUDENT: "student", ALUMNI: "alumni" };

export function hasRole(user, role) {
  return user?.role?.toLowerCase() === role;
}

export function isAlumni(user) {
  return hasRole(user, ROLES.ALUMNI);
}
