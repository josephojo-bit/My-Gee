/**
 * Nigerian phone number helpers.
 * IMPORTANT: Never log phone numbers anywhere or persist them in storage.
 * Use only in memory while active to build WhatsApp / tel: action links.
 */

const LOCAL_NG_REGEX = /^0[789][01]\d{8}$/;
const INTL_NG_REGEX = /^\+?234[789][01]\d{8}$/;

export function normalizeNigerianInput(raw: string): string {
  return raw.replace(/[\s\-()]/g, '').trim();
}

export function isValidNigerianMobile(raw: string): boolean {
  const cleaned = normalizeNigerianInput(raw);
  return LOCAL_NG_REGEX.test(cleaned) || INTL_NG_REGEX.test(cleaned);
}

export function toLocalNigerianFormat(raw: string): string {
  const cleaned = normalizeNigerianInput(raw);
  if (cleaned.startsWith('+234')) {
    return `0${cleaned.slice(4)}`;
  }
  if (cleaned.startsWith('234') && cleaned.length === 13) {
    return `0${cleaned.slice(3)}`;
  }
  return cleaned;
}

export function buildPhoneLinks(
  raw: string | null | undefined,
  whatsappMessage?: string,
): {
  whatsappUrl: string | null;
  telUrl: string | null;
} {
  if (!raw) {
    return {whatsappUrl: null, telUrl: null};
  }

  const cleaned = normalizeNigerianInput(raw);
  let digits = cleaned.replace(/^\+/, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `234${digits.slice(1)}`;
  }

  if (!/^\d{10,15}$/.test(digits)) {
    return {whatsappUrl: null, telUrl: null};
  }

  const baseWa = `https://wa.me/${digits}`;
  const whatsappUrl = whatsappMessage
    ? `${baseWa}?text=${encodeURIComponent(whatsappMessage)}`
    : baseWa;

  return {
    whatsappUrl,
    telUrl: `tel:+${digits}`,
  };
}
