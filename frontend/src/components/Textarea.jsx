import { useId } from "react";

export default function Textarea({ label, error, className = "", rows = 5, ...props }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-xs font-bold uppercase tracking-widest text-muted">
          {label}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        className={`rounded-card border bg-surface px-3 py-2 text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-background disabled:opacity-60 ${
          error ? "border-error" : "border-border"
        }`}
        {...props}
      />
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}