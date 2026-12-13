// IC-37: an alumnus's WhatsApp and LinkedIn for logged in users.
// The API only sends links the alumnus opted in to share (null otherwise),
// and only to logged in, confirmed users. Links open in a new tab; there is
// no in-app chat.
import { hasContactLinks, isSafeUrl } from "../contactLinks";

export default function AlumniContactLinks({ whatsapp, linkedinUrl, className = "" }) {
  if (!hasContactLinks({ whatsapp, linkedinUrl })) return null;
  const digits = (whatsapp || "").replace(/\D/g, "");

  return (
    <div className={`flex flex-wrap gap-x-4 gap-y-1 text-sm ${className}`}>
      {digits && (
        <a
          href={`https://wa.me/${digits}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary hover:underline"
        >
          WhatsApp: {whatsapp}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {isSafeUrl(linkedinUrl) && (
        <a
          href={linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary hover:underline"
        >
          LinkedIn profile
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}
