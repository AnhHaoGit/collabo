"use client";

import { COUNTRIES } from "@/lib/profile";
import { Field } from "@/components/form/fields";

export function PhoneField({
  label,
  country,
  digits,
  onChange,
  hint,
  className = "",
}: {
  label: string;
  country: string;
  digits: string;
  onChange: (next: { country: string; digits: string }) => void;
  hint?: string;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <div className="flex gap-2">
        <select
          className="field w-[122px] shrink-0"
          value={country}
          aria-label="Country code"
          onChange={(event) =>
            onChange({ country: event.target.value, digits })
          }
        >
          {COUNTRIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.flag} {item.dial}
            </option>
          ))}
        </select>
        <input
          className="field"
          type="tel"
          inputMode="tel"
          value={digits}
          maxLength={15}
          placeholder="912 345 678"
          onChange={(event) =>
            onChange({
              country,
              digits: event.target.value.replace(/[^\d]/g, "").slice(0, 15),
            })
          }
        />
      </div>
    </Field>
  );
}
