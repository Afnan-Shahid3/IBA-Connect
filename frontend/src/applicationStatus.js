// Must match Application.Status in backend/App/models.py
export const STATUSES = ["Applied", "Interviewing", "Offer", "Rejected"];

const FORWARD = ["Applied", "Interviewing", "Offer"];
const TERMINAL = ["Offer", "Rejected"];

// Same rules as the backend: forward only (stages can be skipped),
// Rejected from any open stage, Offer and Rejected are final.
export function nextStatuses(current) {
  if (TERMINAL.includes(current)) return [];
  return [...FORWARD.slice(FORWARD.indexOf(current) + 1), "Rejected"];
}

export function isFinal(status) {
  return TERMINAL.includes(status);
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}