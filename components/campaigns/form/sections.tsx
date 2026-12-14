"use client";

import { useMemo, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { ChipSelect } from "@/components/form/chip-select";
import { Field, SelectField, TextAreaField, TextField } from "@/components/form/fields";
import { MediaUploader, UploadField } from "@/components/form/upload";
import { PlusIcon, TrashIcon } from "@/components/icons";
import {
  DocumentUploader,
  FieldError,
  NumberInput,
  OptionChips,
  OptionPills,
  TagInput,
  Toggle,
} from "@/components/campaigns/controls";
import { MoneyInput, useCampaignPlace } from "@/components/campaigns/money";
import {
  BUDGET_LINES,
  BUDGET_VISIBILITY,
  CAMPAIGN_INDUSTRIES,
  CAMPAIGN_PLATFORMS,
  CAMPAIGN_VISIBILITY,
  COLLABORATION_TYPES,
  COMPENSATION_MODELS,
  CREATOR_LANGUAGES,
  CREATOR_NICHES,
  CREATOR_TIERS,
  DELIVERABLE_FORMATS,
  INCOME_LEVELS,
  KPI_METRICS,
  KPI_UNITS,
  LIMITS,
  MEASUREMENT_METHODS,
  MILESTONE_OWNERS,
  OBJECTIVES,
  PARTNER_TYPES,
  PRODUCT_CATEGORIES,
  PRODUCT_LINK_PLATFORMS,
  SAMPLE_RETURN,
  TARGET_GENDERS,
  TARGET_INTERESTS,
  TARGET_LOCATIONS,
  TONES,
  USAGE_RIGHTS,
  createEmptyProduct,
  rowId,
  type CampaignFields,
  type CampaignProduct,
  type SectionKey,
} from "@/lib/campaign-types";
import { CURRENCY_OPTIONS, isCurrency } from "@/lib/money";
import { timezoneSelectOptions, type MediaItem } from "@/lib/profile";

export type TeamMember = { id: string; username: string; avatarUrl: string; email: string; role: string };

export type SectionProps<K extends SectionKey> = {
  value: CampaignFields[K];
  set: (patch: Partial<CampaignFields[K]>) => void;
  issues: Record<string, string>;
  show: boolean;
  team: TeamMember[];
  /** Amounts are already written down somewhere in the campaign. */
  currencyLocked: boolean;
};

const asOptions = (items: readonly string[]) => items.map((item) => ({ value: item, label: item }));

function err(props: { issues: Record<string, string>; show: boolean }, key: string): string | undefined {
  return props.show ? props.issues[key] : undefined;
}

function Group({ title, children, hint }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <p className="meta-label">{title}</p>
      {hint ? <p className="mt-1 text-[12px] text-ink-faint">{hint}</p> : null}
      <div className="mt-3 grid gap-4">{children}</div>
    </div>
  );
}

function RowShell({ title, onRemove, children, removable = true }: { title: string; onRemove: () => void; removable?: boolean; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-cream/50 p-4 @md:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-ink">{title}</p>
        {removable ? (
          <button type="button" className="icon-button h-8 w-8" aria-label={`Remove ${title}`} onClick={onRemove}>
            <TrashIcon className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      <div className="grid gap-4">{children}</div>
    </div>
  );
}

function AddRow({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="btn btn-secondary btn-sm w-fit" onClick={onClick} disabled={disabled}>
      <PlusIcon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ */

export function OverviewSection(props: SectionProps<"overview">) {
  const { value, set } = props;
  const zones = useMemo(() => timezoneSelectOptions(), []);
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 @xl:grid-cols-2">
        <div>
          <TextField label="Campaign name" required value={value.name} maxLength={LIMITS.name} placeholder="Summer Glow 2027" onChange={(name) => set({ name })} />
          <FieldError message={err(props, "name")} />
        </div>
        <div>
          <TextField label="Headline" required value={value.headline} maxLength={LIMITS.headline} placeholder="One line creators see first" onChange={(headline) => set({ headline })} />
          <FieldError message={err(props, "headline")} />
        </div>
      </div>

      <UploadField label="Cover image" hint="Wide image, at least 1600 × 600. Shown at the top of the campaign." shape="cover" value={value.coverUrl} onChange={(coverUrl) => set({ coverUrl })} />

      <Field as="div" label="Main objective" required>
        <OptionPills ariaLabel="Main objective" options={OBJECTIVES} value={value.objective} onChange={(objective) => set({ objective, secondaryObjectives: value.secondaryObjectives.filter((item) => item !== objective) })} />
        <FieldError message={err(props, "objective")} />
      </Field>

      <Field as="div" label="Other objectives" hint="Optional. Up to 3.">
        <OptionChips
          ariaLabel="Other objectives"
          options={OBJECTIVES.filter((option) => option.value !== value.objective)}
          value={value.secondaryObjectives}
          onChange={(next) => set({ secondaryObjectives: next.slice(0, 3) })}
        />
      </Field>

      <Field as="div" label="Industry" required hint="Up to 3.">
        <ChipSelect options={CAMPAIGN_INDUSTRIES} value={value.industries} max={3} onChange={(industries) => set({ industries })} />
        <FieldError message={err(props, "industries")} />
      </Field>

      <Field as="div" label="How you want to work together" required>
        <ChipSelect options={COLLABORATION_TYPES} value={value.collaborationTypes} onChange={(collaborationTypes) => set({ collaborationTypes })} />
        <FieldError message={err(props, "collaborationTypes")} />
      </Field>

      <div className="grid gap-4 @xl:grid-cols-2">
        <label className="block min-w-0">
          <span className="field-label">Currency</span>
          <select className="field" value={value.currency} disabled={props.currencyLocked} onChange={(event) => set({ currency: event.target.value })}>
            {CURRENCY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <span className="field-hint block">{props.currencyLocked ? "Fees, costs, orders or payments are already written down, so this can't change." : "Every price, fee, cost and report uses it. Amounts you already typed are not converted."}</span>
        </label>
        <label className="block min-w-0">
          <span className="field-label">Time zone</span>
          <select className="field" value={value.timezone} onChange={(event) => set({ timezone: event.target.value })}>
            {zones.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <span className="field-hint block">Deadlines, orders and daily charts follow the days there.</span>
        </label>
      </div>

      <div>
        <TextAreaField label="Description" value={value.description} maxLength={LIMITS.description} rows={6} placeholder="The story behind the campaign, what makes it interesting and what you expect from partners." onChange={(description) => set({ description })} />
        <FieldError message={err(props, "description")} />
      </div>

      <Field as="div" label="Keywords" hint="Optional. Help people find the campaign in search. Press Enter after each.">
        <TagInput value={value.tags} max={12} placeholder="skincare, summer, gen z…" onChange={(tags) => set({ tags })} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ProductEditor({ product, index, onChange, onRemove, removable, props }: {
  product: CampaignProduct;
  index: number;
  onChange: (patch: Partial<CampaignProduct>) => void;
  onRemove: () => void;
  removable: boolean;
  props: SectionProps<"products">;
}) {
  const { currency, example } = useCampaignPlace();
  return (
    <RowShell title={product.name || `Product ${index + 1}`} onRemove={onRemove} removable={removable}>
      <div className="grid gap-4 @xl:grid-cols-2">
        <div>
          <TextField label="Product name" required value={product.name} maxLength={120} onChange={(name) => onChange({ name })} />
          <FieldError message={err(props, `${index}.name`)} />
        </div>
        <div>
          <SelectField label="Category" required value={product.category} placeholder="Pick a category" options={asOptions(PRODUCT_CATEGORIES)} onChange={(category) => onChange({ category })} />
          <FieldError message={err(props, `${index}.category`)} />
        </div>
      </div>
      <div>
        <TextAreaField label="What it is" value={product.description} maxLength={1200} rows={3} onChange={(description) => onChange({ description })} />
        <FieldError message={err(props, `${index}.description`)} />
      </div>
      <Field as="div" label="Key selling points" hint="Up to 5. Press Enter after each.">
        <TagInput value={product.sellingPoints} max={5} placeholder="Lasts 24 hours, vegan…" onChange={(sellingPoints) => onChange({ sellingPoints })} />
      </Field>
      <div className="grid gap-4 @xl:grid-cols-2">
        <Field as="div" label="Retail price">
          <MoneyInput value={product.price} currency={currency} placeholder={example(17.5)} onChange={(price) => onChange({ price })} ariaLabel="Retail price" />
        </Field>
      </div>

      <Field as="div" label="Where to buy" hint="Optional. Store or product links.">
        <div className="grid gap-2">
          {product.links.map((link, linkIndex) => (
            <div key={linkIndex} className="flex flex-col gap-2 @md:flex-row">
              <select className="field @md:w-44" value={link.platform} aria-label="Store" onChange={(event) => onChange({ links: product.links.map((item, i) => (i === linkIndex ? { ...item, platform: event.target.value } : item)) })}>
                {PRODUCT_LINK_PLATFORMS.map((platform) => (
                  <option key={platform} value={platform}>{platform}</option>
                ))}
              </select>
              <input className="field flex-1" type="url" inputMode="url" placeholder="https://" value={link.url} aria-label="Link" onChange={(event) => onChange({ links: product.links.map((item, i) => (i === linkIndex ? { ...item, url: event.target.value } : item)) })} />
              <button type="button" className="icon-button self-end @md:self-auto" aria-label="Remove link" onClick={() => onChange({ links: product.links.filter((_, i) => i !== linkIndex) })}>
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          ))}
          <AddRow label="Add a link" disabled={product.links.length >= 6} onClick={() => onChange({ links: [...product.links, { platform: PRODUCT_LINK_PLATFORMS[0], url: "" }] })} />
        </div>
      </Field>

      <MediaUploader
        label="Photos and videos"
        items={product.media as MediaItem[]}
        max={LIMITS.media}
        onChange={(media) => onChange({ media })}
      />

      <Toggle checked={product.sampleProvided} onChange={(sampleProvided) => onChange({ sampleProvided })} label="Send product samples to partners" hint="Partners receive the product before they make content." />
      {product.sampleProvided ? (
        <div className="grid gap-4 @xl:grid-cols-2">
          <Field as="div" label="Samples per partner">
            <NumberInput value={product.sampleQuantity} placeholder="1" max={100000} onChange={(sampleQuantity) => onChange({ sampleQuantity })} ariaLabel="Samples per partner" />
          </Field>
          <Field as="div" label="After the campaign">
            <OptionPills ariaLabel="After the campaign" options={SAMPLE_RETURN} value={product.sampleReturn} onChange={(sampleReturn) => onChange({ sampleReturn })} />
          </Field>
        </div>
      ) : null}
    </RowShell>
  );
}

export function ProductsSection(props: SectionProps<"products">) {
  const { value, set } = props;
  const items = value.items;
  return (
    <div className="grid gap-4">
      {items.map((product, index) => (
        <ProductEditor
          key={product.id}
          product={product}
          index={index}
          props={props}
          removable={items.length > 1}
          onRemove={() => set({ items: items.filter((item) => item.id !== product.id) })}
          onChange={(patch) => set({ items: items.map((item) => (item.id === product.id ? { ...item, ...patch } : item)) })}
        />
      ))}
      <FieldError message={err(props, "items")} />
      <AddRow label="Add another product" disabled={items.length >= LIMITS.products} onClick={() => set({ items: [...items, createEmptyProduct()] })} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function GoalsSection(props: SectionProps<"goals">) {
  const { value, set } = props;
  const kpis = value.kpis;
  const { currency, example, count } = useCampaignPlace();
  return (
    <div className="grid gap-5">
      <Group title="KPIs" hint="Mark one as the main KPI. It is shown first on the campaign.">
        {kpis.map((kpi, index) => (
          <div key={kpi.id} className="grid gap-3 rounded-2xl border border-line bg-cream/50 p-4 @3xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] @3xl:items-end">
            <div>
              <SelectField label="Metric" required value={kpi.metric} placeholder="Pick" options={asOptions(KPI_METRICS)} onChange={(metric) => set({ kpis: kpis.map((item) => (item.id === kpi.id ? { ...item, metric } : item)) })} />
              <FieldError message={err(props, `${index}.metric`)} />
            </div>
            <Field as="div" label="Target" required>
              {isCurrency(kpi.unit)
                ? <MoneyInput value={kpi.target} currency={currency} placeholder={example(10_000)} onChange={(target) => set({ kpis: kpis.map((item) => (item.id === kpi.id ? { ...item, target } : item)) })} ariaLabel="Target" invalid={Boolean(err(props, `${index}.target`))} />
                : <NumberInput value={kpi.target} decimals={kpi.unit === "%"} placeholder={count(500_000)} onChange={(target) => set({ kpis: kpis.map((item) => (item.id === kpi.id ? { ...item, target } : item)) })} ariaLabel="Target" invalid={Boolean(err(props, `${index}.target`))} />}
              <FieldError message={err(props, `${index}.target`)} />
            </Field>
            <SelectField label="Unit" value={isCurrency(kpi.unit) ? currency : kpi.unit} placeholder="—" options={asOptions([...KPI_UNITS, currency])} onChange={(unit) => set({ kpis: kpis.map((item) => (item.id === kpi.id ? { ...item, unit } : item)) })} />
            <div className="flex items-center gap-2 pb-1">
              <button type="button" className="chip" data-active={kpi.primary} aria-pressed={kpi.primary} onClick={() => set({ kpis: kpis.map((item) => ({ ...item, primary: item.id === kpi.id })) })}>
                Main
              </button>
              {kpis.length > 1 ? (
                <button type="button" className="icon-button h-9 w-9" aria-label="Remove KPI" onClick={() => {
                  const next = kpis.filter((item) => item.id !== kpi.id);
                  if (kpi.primary && next[0]) next[0] = { ...next[0], primary: true };
                  set({ kpis: next });
                }}>
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        ))}
        <FieldError message={err(props, "kpis")} />
        <AddRow label="Add a KPI" disabled={kpis.length >= LIMITS.kpis} onClick={() => set({ kpis: [...kpis, { id: rowId("k"), metric: "", target: null, unit: "", primary: !kpis.length }] })} />
      </Group>

      <Group title="Measurement">
        <Field as="div" label="How results are tracked" hint="Optional.">
          <ChipSelect options={MEASUREMENT_METHODS} value={value.measurement} onChange={(measurement) => set({ measurement })} />
        </Field>
        <TextAreaField label="What success looks like" value={value.successDefinition} maxLength={600} rows={3} placeholder="E.g. 2,000 orders with the code GLOW in 30 days." onChange={(successDefinition) => set({ successDefinition })} />
      </Group>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function AudienceSection(props: SectionProps<"audience">) {
  const { value, set } = props;
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 @xl:grid-cols-2">
        <Field as="div" label="Age range" required hint="13 to 65+.">
          <div className="flex items-center gap-2">
            <NumberInput value={value.ageMin} max={65} onChange={(ageMin) => set({ ageMin: ageMin ?? 13 })} ariaLabel="Youngest age" invalid={Boolean(err(props, "age"))} />
            <span className="text-ink-faint">–</span>
            <NumberInput value={value.ageMax} max={65} onChange={(ageMax) => set({ ageMax: ageMax ?? 65 })} ariaLabel="Oldest age" invalid={Boolean(err(props, "age"))} />
          </div>
          <FieldError message={err(props, "age")} />
        </Field>
        <Field as="div" label="Gender">
          <OptionPills ariaLabel="Gender" options={TARGET_GENDERS} value={value.gender} onChange={(gender) => set({ gender })} />
        </Field>
      </div>
      <Field as="div" label="Where they live" required>
        <ChipSelect options={TARGET_LOCATIONS} value={value.locations} onChange={(locations) => set({ locations })} />
        <FieldError message={err(props, "locations")} />
      </Field>
      <Field as="div" label="Interests" hint="Optional. Up to 8.">
        <ChipSelect options={TARGET_INTERESTS} value={value.interests} max={8} onChange={(interests) => set({ interests })} />
      </Field>
      <Field as="div" label="Income level" hint="Optional.">
        <ChipSelect options={INCOME_LEVELS} value={value.incomeLevels} onChange={(incomeLevels) => set({ incomeLevels })} />
      </Field>
      <div className="grid gap-4 @xl:grid-cols-2">
        <TextAreaField label="Customer persona" value={value.persona} maxLength={800} rows={4} placeholder="Office workers 22–30 in big cities who care about their skin but have little time…" onChange={(persona) => set({ persona })} />
        <TextAreaField label="Their problems" value={value.painPoints} maxLength={800} rows={4} placeholder="Oily skin in hot weather, makeup that does not last…" onChange={(painPoints) => set({ painPoints })} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function RequirementsSection(props: SectionProps<"requirements">) {
  const { value, set } = props;
  return (
    <div className="grid gap-5">
      <Field as="div" label="Who can join" required hint="People from other brands can only read the campaign.">
        <OptionChips ariaLabel="Who can join" options={PARTNER_TYPES} value={value.partnerTypes} onChange={(partnerTypes) => set({ partnerTypes })} />
        <FieldError message={err(props, "partnerTypes")} />
      </Field>

      <Group title="Creators">
        <Field as="div" label="Creator size">
          <OptionChips ariaLabel="Creator size" options={CREATOR_TIERS} value={value.tiers} onChange={(tiers) => set({ tiers })} />
        </Field>
        <div className="grid gap-4 @2xl:grid-cols-3">
          <Field as="div" label="Min followers">
            <NumberInput value={value.minFollowers} placeholder="10.000" onChange={(minFollowers) => set({ minFollowers })} ariaLabel="Minimum followers" />
          </Field>
          <Field as="div" label="Min engagement rate">
            <NumberInput value={value.minEngagementRate} decimals suffix="%" max={100} placeholder="3" onChange={(minEngagementRate) => set({ minEngagementRate })} ariaLabel="Minimum engagement rate" />
          </Field>
          <Field as="div" label="Partners needed">
            <NumberInput value={value.creatorCount} placeholder="10" max={10000} onChange={(creatorCount) => set({ creatorCount })} ariaLabel="Partners needed" />
          </Field>
        </div>
        <Field as="div" label="Niches">
          <ChipSelect options={CREATOR_NICHES} value={value.niches} max={6} onChange={(niches) => set({ niches })} />
        </Field>
        <div className="grid gap-4 @xl:grid-cols-2">
          <Field as="div" label="Partner location">
            <ChipSelect options={TARGET_LOCATIONS} value={value.locations} onChange={(locations) => set({ locations })} />
          </Field>
          <Field as="div" label="Languages">
            <ChipSelect options={CREATOR_LANGUAGES} value={value.languages} onChange={(languages) => set({ languages })} />
          </Field>
        </div>
      </Group>

      <Group title="Terms">
        <div className="grid gap-4 @xl:grid-cols-2">
          <Field as="div" label="Exclusivity" hint="Days the partner cannot work with competitors.">
            <NumberInput value={value.exclusivityDays} suffix="days" max={3650} placeholder="30" onChange={(exclusivityDays) => set({ exclusivityDays })} ariaLabel="Exclusivity days" />
          </Field>
          <Field as="div" label="Competitors to avoid">
            <TagInput value={value.competitors} max={10} placeholder="Brand names…" onChange={(competitors) => set({ competitors })} />
          </Field>
        </div>
        <Field as="div" label="Content usage rights">
          <OptionPills ariaLabel="Content usage rights" options={USAGE_RIGHTS} value={value.usageRights} onChange={(usageRights) => set({ usageRights })} />
        </Field>
        {value.usageRights !== "none" ? (
          <Field as="div" label="For how long">
            <NumberInput value={value.usageMonths} suffix="months" max={120} placeholder="6" onChange={(usageMonths) => set({ usageMonths })} ariaLabel="Usage months" />
          </Field>
        ) : null}
      </Group>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ContentSection(props: SectionProps<"content">) {
  const { value, set } = props;
  const rows = value.deliverables;

  /* A platform that is taken away also leaves the deliverables that used it. */
  function setPlatforms(platforms: string[]) {
    const gone = value.platforms.filter((item) => !platforms.includes(item));
    set({ platforms, deliverables: rows.map((item) => (gone.includes(item.platform) ? { ...item, platform: "" } : item)) });
  }

  /* Every platform can be picked here. One that is new also joins the list above. */
  function setRowPlatform(id: string, platform: string) {
    set({
      platforms: !platform || value.platforms.includes(platform) ? value.platforms : [...value.platforms, platform],
      deliverables: rows.map((item) => (item.id === id ? { ...item, platform } : item)),
    });
  }

  return (
    <div className="grid gap-5">
      <Field as="div" label="Platforms" required>
        <ChipSelect options={CAMPAIGN_PLATFORMS} value={value.platforms} onChange={setPlatforms} />
        <FieldError message={err(props, "platforms")} />
      </Field>

      <Group title="Deliverables" hint="What each partner makes.">
        {rows.map((row, index) => (
          <div key={row.id} className="grid gap-3 rounded-2xl border border-line bg-cream/50 p-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_minmax(0,1.3fr)_auto] @3xl:items-end">
            <div>
              <SelectField label="Platform" required value={row.platform} placeholder="Pick" options={asOptions(CAMPAIGN_PLATFORMS)} onChange={(platform) => setRowPlatform(row.id, platform)} />
              <FieldError message={err(props, `${index}.platform`)} />
            </div>
            <div>
              <SelectField label="Format" required value={row.format} placeholder="Pick" options={asOptions(DELIVERABLE_FORMATS)} onChange={(format) => set({ deliverables: rows.map((item) => (item.id === row.id ? { ...item, format } : item)) })} />
              <FieldError message={err(props, `${index}.format`)} />
            </div>
            <Field as="div" label="Qty" required>
              <NumberInput value={row.quantity} max={1000} onChange={(quantity) => set({ deliverables: rows.map((item) => (item.id === row.id ? { ...item, quantity } : item)) })} ariaLabel="Quantity" invalid={Boolean(err(props, `${index}.quantity`))} />
            </Field>
            <TextField label="Notes" value={row.notes} maxLength={200} placeholder="60s, vertical, show the texture" onChange={(notes) => set({ deliverables: rows.map((item) => (item.id === row.id ? { ...item, notes } : item)) })} />
            {rows.length > 1 ? (
              <button type="button" className="icon-button mb-1 h-9 w-9" aria-label="Remove deliverable" onClick={() => set({ deliverables: rows.filter((item) => item.id !== row.id) })}>
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            ) : <span />}
          </div>
        ))}
        <FieldError message={err(props, "deliverables")} />
        <AddRow label="Add a deliverable" disabled={rows.length >= LIMITS.deliverables} onClick={() => set({ deliverables: [...rows, { id: rowId("d"), platform: "", format: "", quantity: 1, notes: "" }] })} />
      </Group>

      <Group title="Message">
        <div>
          <TextField label="Key message" required value={value.keyMessage} maxLength={200} placeholder="The one thing viewers should remember" onChange={(keyMessage) => set({ keyMessage })} />
          <FieldError message={err(props, "keyMessage")} />
        </div>
        <TextAreaField label="Creative brief" value={value.brief} maxLength={LIMITS.description} rows={5} placeholder="Story ideas, scenes, what to show and how." onChange={(brief) => set({ brief })} />
        <Field as="div" label="Tone">
          <ChipSelect options={TONES} value={value.tones} max={3} onChange={(tones) => set({ tones })} />
        </Field>
        <div className="grid gap-4 @xl:grid-cols-2">
          <Field as="div" label="Do">
            <TagInput value={value.dos} max={12} placeholder="Show before / after…" onChange={(dos) => set({ dos })} />
          </Field>
          <Field as="div" label="Don't">
            <TagInput value={value.donts} max={12} placeholder="Mention competitors…" onChange={(donts) => set({ donts })} />
          </Field>
          <Field as="div" label="Hashtags">
            <TagInput value={value.hashtags} max={15} prefix="#" placeholder="#SummerGlow" onChange={(hashtags) => set({ hashtags })} />
          </Field>
          <Field as="div" label="Accounts to tag">
            <TagInput value={value.mentions} max={10} prefix="@" placeholder="@brand" onChange={(mentions) => set({ mentions })} />
          </Field>
        </div>
        <Field as="div" label="Reference links" hint="Videos or posts you like. Must start with https://">
          <TagInput value={value.references} max={8} placeholder="https://…" onChange={(references) => set({ references: references.filter((link) => /^https?:\/\//i.test(link)) })} />
        </Field>
      </Group>

      <Group title="Review">
        <Toggle checked={value.draftReview} onChange={(draftReview) => set({ draftReview })} label="Review drafts before posting" hint="Partners send a draft first and post after you approve it." />
        {value.draftReview ? (
          <Field as="div" label="Rounds of changes">
            <NumberInput value={value.maxRevisions} max={10} placeholder="2" onChange={(maxRevisions) => set({ maxRevisions })} ariaLabel="Rounds of changes" />
          </Field>
        ) : null}
        <Toggle checked={value.adDisclosure} onChange={(adDisclosure) => set({ adDisclosure })} label="Label posts as ads" hint="Partners mark the content as paid partnership or #ad." />
      </Group>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function BudgetSection(props: SectionProps<"budget">) {
  const { value, set } = props;
  const { currency, example, money } = useCampaignPlace();
  const allocated = value.allocation.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const stagePercent = value.paymentStages.reduce((sum, stage) => sum + (stage.percent ?? 0), 0);
  const showCommission = value.compensationModel === "commission" || value.compensationModel === "hybrid";

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 @xl:grid-cols-2">
        <Field as="div" label="Total budget" required>
          <MoneyInput value={value.total} currency={currency} placeholder={example(10_000)} onChange={(total) => set({ total })} ariaLabel="Total budget" invalid={Boolean(err(props, "total"))} />
          <FieldError message={err(props, "total")} />
        </Field>
        <Field as="div" label="What partners see" required>
          <OptionPills ariaLabel="What partners see" options={BUDGET_VISIBILITY} value={value.visibility} onChange={(visibility) => set({ visibility })} />
        </Field>
      </div>

      <Field as="div" label="How partners are paid" required>
        <OptionPills ariaLabel="How partners are paid" options={COMPENSATION_MODELS} value={value.compensationModel} onChange={(compensationModel) => set({ compensationModel })} />
        <FieldError message={err(props, "compensationModel")} />
      </Field>

      <div className="grid gap-4 @2xl:grid-cols-3">
        <Field as="div" label="Fee per partner · from">
          <MoneyInput value={value.feeMin} currency={currency} onChange={(feeMin) => set({ feeMin })} ariaLabel="Minimum fee" />
        </Field>
        <Field as="div" label="Fee per partner · to">
          <MoneyInput value={value.feeMax} currency={currency} onChange={(feeMax) => set({ feeMax })} ariaLabel="Maximum fee" invalid={Boolean(err(props, "feeMax"))} />
          <FieldError message={err(props, "feeMax")} />
        </Field>
        {showCommission ? (
          <Field as="div" label="Commission" required>
            <NumberInput value={value.commissionRate} decimals suffix="%" max={100} placeholder="10" onChange={(commissionRate) => set({ commissionRate })} ariaLabel="Commission" invalid={Boolean(err(props, "commissionRate"))} />
            <FieldError message={err(props, "commissionRate")} />
          </Field>
        ) : null}
      </div>

      <Group title="Budget split · members only" hint={value.total ? `Allocated ${money(allocated)} of ${money(value.total)}.` : "Optional."}>
        {value.allocation.map((line) => (
          <div key={line.id} className="flex flex-col gap-2 @md:flex-row @md:items-center">
            <select className="field @md:w-52" value={line.label} aria-label="Budget line" onChange={(event) => set({ allocation: value.allocation.map((item) => (item.id === line.id ? { ...item, label: event.target.value } : item)) })}>
              {BUDGET_LINES.map((label) => <option key={label} value={label}>{label}</option>)}
            </select>
            <div className="flex-1">
              <MoneyInput value={line.amount} currency={currency} onChange={(amount) => set({ allocation: value.allocation.map((item) => (item.id === line.id ? { ...item, amount } : item)) })} ariaLabel="Amount" />
            </div>
            <button type="button" className="icon-button self-end @md:self-auto" aria-label="Remove line" onClick={() => set({ allocation: value.allocation.filter((item) => item.id !== line.id) })}>
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
        {value.total && allocated > value.total ? <p className="field-error">The split is larger than the total budget.</p> : null}
        <AddRow label="Add a line" disabled={value.allocation.length >= 8} onClick={() => set({ allocation: [...value.allocation, { id: rowId("b"), label: BUDGET_LINES[0], amount: null }] })} />
      </Group>

      <Group title="Payment · members only">
        <TextAreaField label="Payment terms" value={value.paymentTerms} maxLength={1000} rows={3} placeholder="Bank transfer within 15 days after the post goes live…" onChange={(paymentTerms) => set({ paymentTerms })} />
        {value.paymentStages.map((stage) => (
          <div key={stage.id} className="grid gap-2 @xl:grid-cols-[minmax(0,1.3fr)_110px_minmax(0,1fr)_auto] @md:items-center">
            <input className="field" value={stage.label} placeholder="Deposit" aria-label="Stage" onChange={(event) => set({ paymentStages: value.paymentStages.map((item) => (item.id === stage.id ? { ...item, label: event.target.value } : item)) })} />
            <NumberInput value={stage.percent} suffix="%" max={100} onChange={(percent) => set({ paymentStages: value.paymentStages.map((item) => (item.id === stage.id ? { ...item, percent } : item)) })} ariaLabel="Percent" />
            <input className="field" value={stage.due} placeholder="When the brief is signed" aria-label="When" onChange={(event) => set({ paymentStages: value.paymentStages.map((item) => (item.id === stage.id ? { ...item, due: event.target.value } : item)) })} />
            <button type="button" className="icon-button" aria-label="Remove stage" onClick={() => set({ paymentStages: value.paymentStages.filter((item) => item.id !== stage.id) })}>
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
        {value.paymentStages.length && stagePercent !== 100 ? (
          <p className="text-[12px] text-[#b45309]">Stages add up to {stagePercent}%. They usually add up to 100%.</p>
        ) : null}
        <AddRow label="Add a payment stage" disabled={value.paymentStages.length >= 6} onClick={() => set({ paymentStages: [...value.paymentStages, { id: rowId("s"), label: "", percent: null, due: "" }] })} />
      </Group>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function TimelineSection(props: SectionProps<"timeline">) {
  const { value, set } = props;
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 @2xl:grid-cols-3">
        <Field label="Applications close">
          <input type="date" className="field" value={value.applicationDeadline} aria-invalid={Boolean(err(props, "applicationDeadline")) || undefined} onChange={(event) => set({ applicationDeadline: event.target.value })} />
          <FieldError message={err(props, "applicationDeadline")} />
        </Field>
        <Field label="Start date" required>
          <input type="date" className="field" value={value.startDate} aria-invalid={Boolean(err(props, "startDate")) || undefined} onChange={(event) => set({ startDate: event.target.value })} />
          <FieldError message={err(props, "startDate")} />
        </Field>
        <Field label="End date" required>
          <input type="date" className="field" value={value.endDate} min={value.startDate || undefined} aria-invalid={Boolean(err(props, "endDate")) || undefined} onChange={(event) => set({ endDate: event.target.value })} />
          <FieldError message={err(props, "endDate")} />
        </Field>
      </div>
      <Toggle checked={value.estimated} onChange={(estimated) => set({ estimated })} label="These dates are estimates" hint="Partners see an “estimated” label and know the dates may move." />

      <Group title="Milestones" hint="Optional. Briefing, draft due, posting window, report…">
        {value.milestones.map((milestone) => (
          <div key={milestone.id} className="grid gap-2 rounded-2xl border border-line bg-cream/50 p-3 @3xl:grid-cols-[minmax(0,1.2fr)_150px_130px_minmax(0,1fr)_auto] @3xl:items-center">
            <input className="field" value={milestone.name} placeholder="Drafts due" aria-label="Milestone" onChange={(event) => set({ milestones: value.milestones.map((item) => (item.id === milestone.id ? { ...item, name: event.target.value } : item)) })} />
            <input type="date" className="field" value={milestone.date} aria-label="Date" onChange={(event) => set({ milestones: value.milestones.map((item) => (item.id === milestone.id ? { ...item, date: event.target.value } : item)) })} />
            <select className="field" value={milestone.owner} aria-label="Owner" onChange={(event) => set({ milestones: value.milestones.map((item) => (item.id === milestone.id ? { ...item, owner: event.target.value } : item)) })}>
              {MILESTONE_OWNERS.map((owner) => <option key={owner} value={owner}>{owner}</option>)}
            </select>
            <input className="field" value={milestone.notes} placeholder="Notes" aria-label="Notes" onChange={(event) => set({ milestones: value.milestones.map((item) => (item.id === milestone.id ? { ...item, notes: event.target.value } : item)) })} />
            <button type="button" className="icon-button justify-self-end" aria-label="Remove milestone" onClick={() => set({ milestones: value.milestones.filter((item) => item.id !== milestone.id) })}>
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
        <AddRow label="Add a milestone" disabled={value.milestones.length >= LIMITS.milestones} onClick={() => set({ milestones: [...value.milestones, { id: rowId("m"), name: "", date: "", owner: "Brand", notes: "" }] })} />
      </Group>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ResourcesSection(props: SectionProps<"resources">) {
  const { value, set, team } = props;
  return (
    <div className="grid gap-5">
      <Group title="Files" hint="Briefs, brand guidelines, contracts. Choose who can open each one.">
        <DocumentUploader files={value.files} max={LIMITS.files} newId={() => rowId("f")} onChange={(files) => set({ files })} />
      </Group>

      <Group title="Contact" hint="Who interested partners should talk to.">
        <Field as="div" label="Contact person" required>
          {team.length ? (
            <div role="radiogroup" aria-label="Contact person" className="grid gap-2 @xl:grid-cols-2">
              {team.map((person) => {
                const active = value.contactUserId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${active ? "border-sage bg-mist" : "border-line bg-white hover:border-moss"}`}
                    onClick={() => set({ contactUserId: person.id })}
                  >
                    <Avatar src={person.avatarUrl} name={person.username} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-ink">{person.username}</span>
                      <span className="block truncate text-[11.5px] text-ink-faint">{person.email}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[12.5px] text-ink-faint">Pick a brand first.</p>
          )}
          <FieldError message={err(props, "contactUserId")} />
        </Field>
        <div className="grid gap-4 @2xl:grid-cols-3">
          <TextField label="Contact email" type="email" inputMode="email" value={value.contactEmail} maxLength={120} placeholder="Uses their account email if empty" onChange={(contactEmail) => set({ contactEmail })} />
          <TextField label="Phone" inputMode="tel" value={value.contactPhone} maxLength={30} onChange={(contactPhone) => set({ contactPhone })} />
          <TextField label="Zalo" value={value.contactZalo} maxLength={60} onChange={(contactZalo) => set({ contactZalo })} />
        </div>
      </Group>

      <Group title="Visibility and applications">
        <Field as="div" label="Who can see the campaign" required>
          <OptionPills ariaLabel="Who can see the campaign" options={CAMPAIGN_VISIBILITY} value={value.visibility} onChange={(visibility) => set({ visibility: visibility as "public" | "brand_only" })} />
        </Field>
        <Toggle checked={value.acceptingApplications} onChange={(acceptingApplications) => set({ acceptingApplications })} label="Accept applications" hint="Turn off to only invite your brand team." />
        <Field as="div" label="Questions for applicants" hint="Optional. Up to 3. Applicants must answer each one.">
          <TagInput value={value.applicationQuestions} max={LIMITS.questions} placeholder="Why does this campaign suit you?" onChange={(applicationQuestions) => set({ applicationQuestions })} />
        </Field>
        <TextAreaField label="Internal notes · members only" value={value.internalNotes} maxLength={2000} rows={3} onChange={(internalNotes) => set({ internalNotes })} />
      </Group>
    </div>
  );
}
