import { useId } from "react";

export default function Select({ label, error, className = "", children, ...props }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`rounded-card border bg-surface px-3 py-2 text-text outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60 ${
          error ? "border-error" : "border-border"
        }`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}