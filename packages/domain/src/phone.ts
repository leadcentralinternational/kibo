export interface PhoneCountry {
  iso: string;
  name: string;
  dialCode: string;
  flag: string;
  placeholder: string;
}

export const DEFAULT_PHONE_COUNTRY_ISO = 'VE';

export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  { iso: 'VE', name: 'Venezuela', dialCode: '+58', flag: '🇻🇪', placeholder: '412 555 1234' },
  { iso: 'US', name: 'Estados Unidos', dialCode: '+1', flag: '🇺🇸', placeholder: '305 555 0199' },
  { iso: 'CO', name: 'Colombia', dialCode: '+57', flag: '🇨🇴', placeholder: '300 555 0199' },
  { iso: 'ES', name: 'España', dialCode: '+34', flag: '🇪🇸', placeholder: '612 345 678' },
  { iso: 'PA', name: 'Panamá', dialCode: '+507', flag: '🇵🇦', placeholder: '6123 4567' },
  { iso: 'DO', name: 'República Dominicana', dialCode: '+1', flag: '🇩🇴', placeholder: '809 555 0199' },
  { iso: 'MX', name: 'México', dialCode: '+52', flag: '🇲🇽', placeholder: '55 1234 5678' },
  { iso: 'AR', name: 'Argentina', dialCode: '+54', flag: '🇦🇷', placeholder: '11 1234 5678' },
  { iso: 'CL', name: 'Chile', dialCode: '+56', flag: '🇨🇱', placeholder: '9 1234 5678' },
  { iso: 'PE', name: 'Perú', dialCode: '+51', flag: '🇵🇪', placeholder: '912 345 678' },
  { iso: 'EC', name: 'Ecuador', dialCode: '+593', flag: '🇪🇨', placeholder: '99 123 4567' },
  { iso: 'BR', name: 'Brasil', dialCode: '+55', flag: '🇧🇷', placeholder: '11 91234 5678' },
  { iso: 'CR', name: 'Costa Rica', dialCode: '+506', flag: '🇨🇷', placeholder: '8312 3456' },
  { iso: 'UY', name: 'Uruguay', dialCode: '+598', flag: '🇺🇾', placeholder: '94 123 456' },
  { iso: 'PY', name: 'Paraguay', dialCode: '+595', flag: '🇵🇾', placeholder: '981 123 456' },
  { iso: 'BO', name: 'Bolivia', dialCode: '+591', flag: '🇧🇴', placeholder: '7123 4567' },
  { iso: 'GT', name: 'Guatemala', dialCode: '+502', flag: '🇬🇹', placeholder: '5123 4567' },
  { iso: 'HN', name: 'Honduras', dialCode: '+504', flag: '🇭🇳', placeholder: '9123 4567' },
  { iso: 'SV', name: 'El Salvador', dialCode: '+503', flag: '🇸🇻', placeholder: '7123 4567' },
  { iso: 'NI', name: 'Nicaragua', dialCode: '+505', flag: '🇳🇮', placeholder: '8123 4567' },
  { iso: 'PR', name: 'Puerto Rico', dialCode: '+1', flag: '🇵🇷', placeholder: '787 555 0199' },
  { iso: 'CA', name: 'Canadá', dialCode: '+1', flag: '🇨🇦', placeholder: '416 555 0199' },
  { iso: 'IT', name: 'Italia', dialCode: '+39', flag: '🇮🇹', placeholder: '312 345 6789' },
  { iso: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹', placeholder: '912 345 678' },
  { iso: 'DE', name: 'Alemania', dialCode: '+49', flag: '🇩🇪', placeholder: '151 2345 6789' },
  { iso: 'FR', name: 'Francia', dialCode: '+33', flag: '🇫🇷', placeholder: '6 12 34 56 78' },
  { iso: 'GB', name: 'Reino Unido', dialCode: '+44', flag: '🇬🇧', placeholder: '7123 456789' },
  { iso: 'PL', name: 'Polonia', dialCode: '+48', flag: '🇵🇱', placeholder: '512 345 678' },
  { iso: 'RU', name: 'Rusia', dialCode: '+7', flag: '🇷🇺', placeholder: '912 345 6789' },
  { iso: 'CN', name: 'China', dialCode: '+86', flag: '🇨🇳', placeholder: '138 0013 8000' },
  { iso: 'AW', name: 'Aruba', dialCode: '+297', flag: '🇦🇼', placeholder: '560 1234' },
  { iso: 'CW', name: 'Curazao', dialCode: '+599', flag: '🇨🇼', placeholder: '9 518 1234' },
  { iso: 'TT', name: 'Trinidad y Tobago', dialCode: '+1', flag: '🇹🇹', placeholder: '868 555 0199' },
] as const;

const COUNTRIES_BY_DIAL_DESC = [...PHONE_COUNTRIES].sort(
  (a, b) => b.dialCode.length - a.dialCode.length
);

export function getPhoneCountryByIso(iso: string): PhoneCountry {
  return (
    PHONE_COUNTRIES.find((c) => c.iso === iso) ??
    PHONE_COUNTRIES[0]
  );
}

/**
 * Parses a stored phone string (e.g. "+58 412 555 1234" or "04125551234")
 * into the matching country and local number portion.
 */
export function parsePhoneValue(rawValue: string | null | undefined): {
  country: PhoneCountry;
  localNumber: string;
} {
  const trimmed = (rawValue ?? '').trim();
  if (!trimmed) {
    return { country: getPhoneCountryByIso(DEFAULT_PHONE_COUNTRY_ISO), localNumber: '' };
  }

  let normalized = trimmed;
  if (normalized.startsWith('00')) {
    normalized = `+${normalized.slice(2)}`;
  }

  if (normalized.startsWith('+')) {
    const compact = `+${normalized.slice(1).replace(/\s+/g, '')}`;
    for (const candidate of COUNTRIES_BY_DIAL_DESC) {
      if (compact.startsWith(candidate.dialCode)) {
        const restDigits = compact.slice(candidate.dialCode.length).replace(/[^\d]/g, '');
        return {
          country: candidate,
          localNumber: restDigits,
        };
      }
    }
  }

  const digitsOnly = trimmed.replace(/[^\d]/g, '');
  const ve = getPhoneCountryByIso(DEFAULT_PHONE_COUNTRY_ISO);
  if (digitsOnly.startsWith('58') && digitsOnly.length >= 11) {
    return { country: ve, localNumber: digitsOnly.slice(2) };
  }
  if (digitsOnly.startsWith('0') && digitsOnly.length >= 10) {
    return { country: ve, localNumber: digitsOnly.slice(1) };
  }
  return { country: ve, localNumber: digitsOnly };
}

/**
 * Combines a country dial code and local number into a standardized E.164-like string.
 */
export function formatPhoneValue(dialCode: string, localNumber: string): string {
  const cleanLocal = localNumber.replace(/[^\d\s-]/g, '').trim();
  if (!cleanLocal) return '';
  return `${dialCode} ${cleanLocal}`.trim();
}
