import { useId } from "react";

export default function Input({ label, error, className = "", ...props }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`rounded-card border bg-surface px-3 py-2 text-text outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-background disabled:opacity-60 ${
          error ? "border-error" : "border-border"
        }`}
        {...props}
      />
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}