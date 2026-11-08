export default function Card({ className = "", children }) {
  return (
    <div
      className={`rounded-card border border-border bg-surface p-6 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}