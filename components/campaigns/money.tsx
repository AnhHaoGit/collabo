"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_CURRENCY, currencyInfo, exampleAmount, formatAmount, formatCount, formatMoney, moneyText, readAmount, roundMoney, shortMoney } from "@/lib/money";
import { DEFAULT_ZONE, dayIn } from "@/lib/zone";

type Place = { currency: string; zone: string };
const PlaceContext = createContext<Place>({ currency: DEFAULT_CURRENCY, zone: DEFAULT_ZONE });

/** Tells everything inside which currency and time zone the campaign uses. */
export function CampaignPlace({ currency, zone, children }: Place & { children: ReactNode }) {
  const value = useMemo(() => ({ currency, zone }), [currency, zone]);
  return <PlaceContext.Provider value={value}>{children}</PlaceContext.Provider>;
}

export function useCampaignPlace() {
  const { currency, zone } = useContext(PlaceContext);
  return useMemo(
    () => ({
      currency,
      zone,
      money: (value: number) => moneyText(value, currency),
      /** A dash when there is no amount. */
      price: (value: number | null | undefined) => formatMoney(value, currency),
      count: (value: number) => formatCount(value, currency),
      example: (dollars: number) => formatAmount(exampleAmount(dollars, currency), currency),
      short: (value: number) => shortMoney(value, currency),
      round: (value: number) => roundMoney(value, currency),
      today: () => dayIn(zone),
    }),
    [currency, zone],
  );
}

/** An amount of money. Keeps what is being typed as it is and tidies it up afterwards. */
export function MoneyInput({
  value,
  onChange,
  currency,
  unit = "",
  plain,
  placeholder,
  max,
  invalid,
  ariaLabel,
  disabled,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  currency: string;
  /** Follows the currency, such as "/order". */
  unit?: string;
  /** No currency code inside, for when a currency list sits next to the field. */
  plain?: boolean;
  placeholder?: string;
  max?: number;
  invalid?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const { decimals } = currencyInfo(currency);
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === null ? "" : formatAmount(value, currency);
  const suffix = `${currency}${unit}`;

  return (
    <div className="relative">
      <input
        className={`field ${plain ? "" : unit ? "pr-24" : "pr-14"}`}
        inputMode={decimals ? "decimal" : "numeric"}
        value={draft ?? shown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        data-invalid={invalid || undefined}
        disabled={disabled}
        onBlur={() => setDraft(null)}
        onChange={(event) => {
          const typed = event.target.value.replace(/[^\d.,]/g, "");
          const read = readAmount(typed, currency);
          const over = read !== null && max !== undefined && read > max;
          if (decimals) setDraft(over ? null : typed);
          onChange(over ? max : read);
        }}
      />
      {plain ? null : <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-ink-faint">{suffix}</span>}
    </div>
  );
}
