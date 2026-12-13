// The heading used at the top of every app page: small red label, uppercase
// serif title, short red rule. Anything passed as children sits on the right.
export default function PageHeader({ eyebrow, title, description, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">{eyebrow}</p>
        )}
        <h1 className="mt-2 text-3xl font-bold uppercase md:text-4xl">{title}</h1>
        <div aria-hidden="true" className="mt-4 h-1 w-16 bg-primary" />
        {description && <p className="mt-4 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}
