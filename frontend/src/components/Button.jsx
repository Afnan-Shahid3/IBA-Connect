const variants = {
  primary: "border border-primary bg-primary text-white hover:border-primary-dark hover:bg-primary-dark",
  secondary: "border border-primary bg-surface text-primary hover:bg-primary-soft",
  danger: "border border-error bg-error text-white hover:opacity-90",
};

export default function Button({
  variant = "primary",
  type = "button",
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`rounded-card px-4 py-2 text-sm font-semibold tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
