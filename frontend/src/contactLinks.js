// IC-37 helpers shared by the contact link components
export const isSafeUrl = (url) => /^https?:\/\//i.test(url || "");

export function hasContactLinks({ whatsapp, linkedinUrl } = {}) {
  return Boolean(whatsapp || isSafeUrl(linkedinUrl));
}
