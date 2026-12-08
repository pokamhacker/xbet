/**
 * Liste exhaustive des identifiants de paris de démonstration par défaut
 * (anciens INITIAL_COUPONS, préfixes 9... et anciens préfixes 8...).
 * Ces paris ne doivent jamais apparaître dans l'historique des utilisateurs,
 * ni être restaurés depuis le stockage local ou synchronisés avec le serveur.
 */

const BASE_DEFAULT_COUPON_IDS: readonly string[] = [
  '9036286027',
  '99736611593',
  '99736180539',
  '99704557249',
  '99656364623',
  '99642570109',
  '99854491023',
  '99809879727',
  '99810937599',
  '99800294973',
  '99755801725',
  '99711034853',
  '99694684045',
  '99694250971',
  '99680022549',
  '99527149789',
  '99485827375',
  '98964599389',
  '98909739359',
  '99193928697',
  '99193515741',
  '99193508467',
  '99147610641',
  '95801058016',
  '96037893293',
  '96180587255',
  '96799754787',
  '96856631156',
  '95133576275',
  '95344055521',
  '95699466605',
  '482910481',
  '96270208738',
  '96118228811',
  '95792134012',
  '94910283741',
  '95104674928',
  '95435548340',
  '95517683766',
  '92574662089',
];

export const LEGACY_DEFAULT_COUPON_ID_LIST: readonly string[] = Array.from(
  new Set(
    BASE_DEFAULT_COUPON_IDS.flatMap((id) =>
      /^9\d{7,}$/.test(id) ? [id, `8${id.slice(1)}`] : [id]
    )
  )
);

export const LEGACY_DEFAULT_COUPON_IDS: ReadonlySet<string> = new Set(
  LEGACY_DEFAULT_COUPON_ID_LIST
);

function normalizeCandidateId(rawId?: string | number | null): string {
  if (rawId === null || rawId === undefined) return '';
  const str = String(rawId).trim();
  if (/^8\d{7,}$/.test(str)) {
    return `9${str.slice(1)}`;
  }
  return str;
}

export function isLegacyDefaultCouponId(rawId?: string | number | null): boolean {
  if (rawId === null || rawId === undefined) return false;
  const rawStr = String(rawId).trim();
  if (!rawStr) return false;
  return (
    LEGACY_DEFAULT_COUPON_IDS.has(rawStr) ||
    LEGACY_DEFAULT_COUPON_IDS.has(normalizeCandidateId(rawStr))
  );
}

export interface CouponLikeForDefaultCheck {
  id?: string | number | null;
  ticketNumber?: string | number | null;
  ticket_number?: string | number | null;
  userId?: string | null;
  user_id?: string | null;
  isUserCreated?: boolean;
}

export function isLegacyDefaultCoupon(coupon?: CouponLikeForDefaultCheck | null): boolean {
  if (!coupon) return false;
  if (coupon.isUserCreated === true) return false;

  const ownerId = String(coupon.userId || coupon.user_id || '').trim();
  if (ownerId === 'user-demo-1') {
    return true;
  }

  return (
    isLegacyDefaultCouponId(coupon.id) ||
    isLegacyDefaultCouponId(coupon.ticketNumber) ||
    isLegacyDefaultCouponId(coupon.ticket_number)
  );
}
