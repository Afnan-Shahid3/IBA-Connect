// Referral = applied to inside IBA Connect (filled red), Shared = external link (outlined).
// onDark: for use on an IBA red background.
export default function TypeBadge({ type, onDark = false, className = "" }) {
  const referral = type === "Referral";
  const look = onDark
    ? referral
      ? "border-white bg-white text-primary"
      : "border-white/80 text-white"
    : referral
      ? "border-primary bg-primary text-white"
      : "border-primary text-primary";
  return (
    <span
      className={`inline-block rounded-card border px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest ${look} ${className}`}
    >
      {type}
    </span>
  );
}
