/** Ticket codes as Booking Service makes them (24 hex characters today), used in SMS links as /t/CODE1.CODE2. */
const codePattern = /^[A-Z0-9]{8,32}$/;

/** At most six tickets fit in one SMS link (Notification Service's TicketLink). */
export const maxCodesPerLink = 6;

/** The codes in a /t/ link, upper-cased; null when the link is not a ticket link. */
export function parseTicketCodes(value: string | null | undefined): string[] | null {
  if (!value) {
    return null;
  }

  const codes = value
    .split('.')
    .map((code) => code.trim().toUpperCase())
    .filter((code) => code !== '');
  if (
    codes.length === 0 ||
    codes.length > maxCodesPerLink ||
    !codes.every((code) => codePattern.test(code))
  ) {
    return null;
  }

  return [...new Set(codes)];
}

/** What the QR code holds; the same as Booking Service's Ticket.QrPayload, which the driver app scans. */
export function ticketPayload(code: string): string {
  return `payani:ticket:${code}`;
}
