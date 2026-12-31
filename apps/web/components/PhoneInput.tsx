'use client';

import { useEffect, useState } from 'react';
import {
  DEFAULT_PHONE_COUNTRY_ISO,
  PHONE_COUNTRIES,
  formatPhoneValue,
  getPhoneCountryByIso,
  parsePhoneValue,
} from '@kibo/domain';

interface PhoneInputProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  minHeightClass?: string;
}

export default function PhoneInput({
  id,
  value,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  className = '',
  minHeightClass = 'min-h-[44px]',
}: PhoneInputProps) {
  const parsed = parsePhoneValue(value);
  const [selectedIso, setSelectedIso] = useState<string>(
    value.trim() ? parsed.country.iso : DEFAULT_PHONE_COUNTRY_ISO
  );

  useEffect(() => {
    if (value.trim()) {
      const nextParsed = parsePhoneValue(value);
      setSelectedIso(nextParsed.country.iso);
    }
  }, [value]);

  const activeCountry = getPhoneCountryByIso(selectedIso);
  const localValue = value.trim() ? parsed.localNumber : '';

  const handleCountryChange = (nextIso: string) => {
    setSelectedIso(nextIso);
    const nextCountry = getPhoneCountryByIso(nextIso);
    if (localValue.trim()) {
      onChange(formatPhoneValue(nextCountry.dialCode, localValue));
    }
  };

  const handleLocalChange = (nextLocal: string) => {
    const sanitized = nextLocal.replace(/[^\d\s-]/g, '');
    onChange(formatPhoneValue(activeCountry.dialCode, sanitized));
  };

  return (
    <div
      className={`flex w-full ${minHeightClass} rounded-lg border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#2B4C7E] transition-colors ${disabled ? 'opacity-60 bg-[#F8FAFC]' : ''} ${className}`}
    >
      <div className="relative flex items-center border-r border-[#CBD5E1] bg-[#F8FAFC] shrink-0">
        <span
          className="pl-2.5 pr-1 text-base leading-none pointer-events-none select-none"
          aria-hidden="true"
        >
          {activeCountry.flag}
        </span>
        <select
          aria-label="Código de país"
          value={activeCountry.iso}
          disabled={disabled}
          onChange={(e) => handleCountryChange(e.target.value)}
          className="appearance-none bg-transparent pl-1 pr-6 py-2 text-xs font-semibold text-[#0F1E36] tabular-nums focus:outline-none cursor-pointer"
        >
          {PHONE_COUNTRIES.map((c) => (
            <option key={c.iso} value={c.iso}>
              {c.flag} {c.name} ({c.dialCode})
            </option>
          ))}
        </select>
        <span
          className="pointer-events-none absolute right-2 text-[10px] text-[#64748B]"
          aria-hidden="true"
        >
          ▾
        </span>
      </div>

      <span className="flex items-center pl-2.5 text-xs font-semibold text-[#64748B] tabular-nums select-none shrink-0">
        {activeCountry.dialCode}
      </span>

      <input
        id={id}
        type="tel"
        inputMode="tel"
        value={localValue}
        disabled={disabled}
        required={required}
        onChange={(e) => handleLocalChange(e.target.value)}
        placeholder={placeholder ?? activeCountry.placeholder}
        className="w-full min-w-0 px-2 py-2 text-sm text-[#0F1E36] bg-transparent tabular-nums focus:outline-none placeholder:text-[#94A3B8]"
      />
    </div>
  );
}
