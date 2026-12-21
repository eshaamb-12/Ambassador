import { MnpCourierError, mnpTrackConsignment, type MnpTrackingResult } from '@/lib/mnpCourier';

export function normalizeMnpConsignmentNumber(raw: string): string {
  return raw.replace(/\D/g, '').trim();
}

/** M&P returned a usable tracking payload (not a null-reference / invalid CN). */
export function mnpTrackingIsValid(tracking: MnpTrackingResult): boolean {
  if (tracking.success) return true;
  return (tracking.events?.length ?? 0) > 0;
}

async function trackIfValid(digits: string): Promise<MnpTrackingResult | null> {
  if (!digits) return null;
  const tracking = await mnpTrackConsignment(digits);
  return mnpTrackingIsValid(tracking) ? tracking : null;
}

function correctionCandidates(digits: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>([digits]);
  // Common portal typo: one missing "0" — try inserting at each position.
  for (let i = 0; i <= digits.length; i++) {
    const candidate = `${digits.slice(0, i)}0${digits.slice(i)}`;
    if (candidate.length <= 20 && !seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
    }
  }
  return out;
}

/**
 * Normalize digits, verify with M&P tracking API, and correct a single missing zero when needed.
 */
export async function resolveMnpConsignmentWithTracking(
  raw: string,
): Promise<{ consignment: string; tracking: MnpTrackingResult; corrected: boolean }> {
  const digits = normalizeMnpConsignmentNumber(raw);
  if (digits.length < 10) {
    throw new MnpCourierError(
      'Enter a valid M&P consignment number (digits only, usually 12–15 characters).',
    );
  }
  if (digits.length > 20) {
    throw new MnpCourierError('Consignment number is too long. Check the number in the M&P portal.');
  }

  let tracking = await trackIfValid(digits);
  if (tracking) {
    const cn = (tracking.consignmentNumber ?? digits).replace(/\D/g, '') || digits;
    return { consignment: cn, tracking, corrected: false };
  }

  for (const candidate of correctionCandidates(digits)) {
    tracking = await trackIfValid(candidate);
    if (tracking) {
      const cn = (tracking.consignmentNumber ?? candidate).replace(/\D/g, '') || candidate;
      return { consignment: cn, tracking, corrected: cn !== digits };
    }
  }

  throw new MnpCourierError(
    `M&P does not recognize consignment ${digits}. Copy the full number from the M&P portal and check every digit.`,
  );
}