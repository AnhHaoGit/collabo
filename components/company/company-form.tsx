"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ChipSelect } from "@/components/form/chip-select";
import {
  Field,
  SectionCard,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { PhoneField } from "@/components/form/phone-field";
import { MediaUploader, UploadField } from "@/components/form/upload";
import {
  ArrowLeftIcon,
  BuildingIcon,
  PlusIcon,
  ShoppingBagIcon,
  TrashIcon,
} from "@/components/icons";
import { PlatformIcon } from "@/components/platform-icon";
import { usePreferences } from "@/components/preferences";
import { PageShell } from "@/components/ui";
import type { CompanyDetail, CompanyView } from "@/lib/company-types";
import {
  AGENCY_PRICING_MODELS,
  AGENCY_SERVICES,
  COMPANY_INDUSTRIES,
  COMPANY_SOCIAL_PLATFORMS,
  LIMITS,
  STORE_PLATFORMS,
  createEmptyCompany,
  splitPhone,
  type CompanyFields,
  type CompanyKind,
  type MediaItem,
  parseCompanyFields,
} from "@/lib/profile";
import type { UserRole } from "@/lib/validation";

export function CompanyForm({ companyId }: { companyId?: string }) {
  const router = useRouter();
  const { t } = usePreferences();
  const copy = t.company;
  const isEdit = Boolean(companyId);

  const [draft, setDraft] = useState<CompanyFields>(createEmptyCompany("brand"));
  const [phone, setPhone] = useState({ country: "VN", digits: "" });
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /* Why there is no form: not allowed, or the profile could not be read. Saving a blank form would wipe the company. */
  const [blocked, setBlocked] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRole() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        const data = (await response.json().catch(() => ({}))) as {
          profile?: { role?: UserRole };
        };

        if (!active) return;
        if (!data.profile?.role) {
          if (!isEdit) {
            setBlocked(t.toast.loadFailed);
            setLoading(false);
          }
          return;
        }

        setRole(data.profile.role);

        if (!isEdit) {
          if (data.profile.role === "kol") setBlocked("Only brand and agency accounts can create a company profile.");
          const kind: CompanyKind =
            data.profile.role === "agency" ? "agency" : "brand";
          setDraft(createEmptyCompany(kind));
          setLoading(false);
        }
      } catch {
        if (active && !isEdit) {
          setBlocked(t.toast.loadFailed);
          setLoading(false);
        }
      }
    }

    async function loadCompany() {
      try {
        const response = await fetch(`/api/companies/${companyId}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as
          | CompanyDetail
          | { error?: string };

        if (!active) {
          return;
        }

        if (!response.ok || !("company" in data)) {
          setBlocked(
            "error" in data && data.error ? data.error : t.toast.loadFailed,
          );
          setLoading(false);
          return;
        }

        const company = data.company;
        if (company.myRole !== "admin") setBlocked("Only company admins can edit this profile.");
        setDraft({
          name: company.name,
          kind: company.kind,
          tagline: company.tagline,
          description: company.description,
          logoUrl: company.logoUrl,
          coverUrl: company.coverUrl,
          website: company.website,
          email: company.email,
          phone: company.phone,
          phoneCountry: company.phoneCountry,
          address: company.address,
          socials: company.socials,
          foundedYear: company.foundedYear,
          teamSize: company.teamSize,
          industries: company.industries,
          storeLinks: company.storeLinks,
          targetAudience: company.targetAudience,
          productMedia: company.productMedia,
          services: company.services,
          pricingModels: company.pricingModels,
        });
        setPhone(splitPhone(company.phone, company.phoneCountry));
        setLoading(false);
      } catch {
        if (active) {
          setBlocked(t.toast.loadFailed);
          setLoading(false);
        }
      }
    }

    void loadRole();

    if (isEdit) {
      void loadCompany();
    }

    return () => {
      active = false;
    };
  }, [companyId, isEdit, t.toast.loadFailed]);

  function setField<K extends keyof CompanyFields>(
    key: K,
    value: CompanyFields[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function updateSocial(index: number, patch: { platform?: string; url?: string }) {
    setField(
      "socials",
      draft.socials.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function updateStore(index: number, patch: { platform?: string; url?: string }) {
    setField(
      "storeLinks",
      draft.storeLinks.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    const payload: CompanyFields = {
      ...draft,
      phone: phone.digits,
      phoneCountry: phone.country,
    };

    /* Same checks as the server, so mistakes show up before the request. */
    const check = parseCompanyFields(payload, draft.kind);
    if (check.error) {
      setError(check.error);
      toast.error(check.error);
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(
        isEdit ? `/api/companies/${companyId}` : "/api/companies",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = (await response.json().catch(() => ({}))) as {
        company?: CompanyView;
        error?: string;
      };

      if (!response.ok || !data.company) {
        setError(data.error ?? t.toast.saveFailed);
        toast.error(data.error ?? t.toast.saveFailed);
        setSaving(false);
        return;
      }

      toast.success(isEdit ? t.toast.companySaved : t.toast.companyCreated);
      router.push(`/app/companies/${data.company.id}`);
      router.refresh();
    } catch {
      setError(t.toast.saveFailed);
      toast.error(t.toast.saveFailed);
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <PageShell>
        <div className="h-80 animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }

  const isBrand = draft.kind === "brand";
  const backHref =
    isEdit && companyId ? `/app/companies/${companyId}` : "/app/profile";
  if (blocked) {
    return (
      <PageShell>
        <div className="card p-8 text-center">
          <p className="text-[14px] text-ink-soft">{blocked}</p>
          <Link href={backHref} className="btn btn-secondary mt-5">
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            Go back
          </Link>
        </div>
      </PageShell>
    );
  }

  const roleHint =
    role === "agency"
      ? "Agency account: this profile is saved as an agency."
      : role === "brand"
        ? "Brand account: this profile is saved as a brand."
        : "";

  return (
    <PageShell>
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {isEdit ? copy.actions.cancel : t.profile.back}
      </Link>

      <header className="mb-7 mt-5">
        <p className="eyebrow">
          {isBrand ? copy.eyebrowBrand : copy.eyebrowAgency}
        </p>
        <div className="mt-3 flex items-start gap-3">
          <span className="icon-chip mt-1">
            <BuildingIcon className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[1.7rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.05rem]">
              {isEdit
                ? copy.editTitle
                : isBrand
                  ? "Create a brand profile"
                  : "Create an agency profile"}
            </h1>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink-soft">
              {isEdit ? "Everyone on Collabo sees this profile." : `${copy.createHint}${roleHint ? ` ${roleHint}` : ""}`}
            </p>
          </div>
        </div>
      </header>

      {error ? (
        <p role="alert" className="alert alert-error mb-5">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <SectionCard title={copy.sections.details}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={copy.fields.name}
              value={draft.name}
              maxLength={80}
              required
              placeholder={isBrand ? "Glow Lab Vietnam" : "Lumen Creator Agency"}
              onChange={(value) => setField("name", value)}
            />

            <div>
              <span className="field-label">Profile type</span>
              <div className="field flex items-center gap-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-mist text-sage-dark">
                  {isBrand ? (
                    <ShoppingBagIcon className="h-3.5 w-3.5" />
                  ) : (
                    <BuildingIcon className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="text-[13px] text-ink">
                  {isBrand ? copy.typeBrand : copy.typeAgency}
                </span>
                <span className="ml-auto text-[11px] text-ink-faint">
                  Fixed by your account
                </span>
              </div>
            </div>

            <TextField
              label={copy.fields.tagline}
              value={draft.tagline}
              maxLength={LIMITS.tagline}
              placeholder={
                isBrand
                  ? "Clean skincare for Vietnam"
                  : "Creators and campaigns, handled"
              }
              onChange={(value) => setField("tagline", value)}
              className="sm:col-span-2"
            />

            <TextAreaField
              label={copy.fields.description}
              value={draft.description}
              maxLength={LIMITS.description}
              rows={5}
              placeholder={
                isBrand
                  ? "What the brand sells, who buys it and how it works with creators."
                  : "The creators you represent, the clients you serve and the campaigns you run."
              }
              onChange={(value) => setField("description", value)}
              className="sm:col-span-2"
            />
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <UploadField
              label={copy.fields.logo}
              kind="image"
              shape="avatar"
              value={draft.logoUrl}
              onChange={(url) => setField("logoUrl", url)}
              hint={copy.hints.productMedia}
            />
            <UploadField
              label={copy.fields.cover}
              kind="image"
              shape="cover"
              value={draft.coverUrl}
              onChange={(url) => setField("coverUrl", url)}
              hint={copy.hints.cover}
            />
          </div>
        </SectionCard>

        <SectionCard title={copy.sections.contact}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={copy.fields.email}
              type="email"
              value={draft.email}
              maxLength={LIMITS.contactEmail}
              placeholder="hello@company.vn"
              onChange={(value) => setField("email", value)}
            />
            <PhoneField
              label={copy.fields.phone}
              country={phone.country}
              digits={phone.digits}
              onChange={setPhone}
            />
            <TextField
              label={copy.fields.website}
              value={draft.website}
              maxLength={LIMITS.website}
              placeholder="https://company.vn"
              onChange={(value) => setField("website", value)}
            />
            <TextField
              label={copy.fields.address}
              value={draft.address}
              maxLength={LIMITS.address}
              placeholder="District 1, Ho Chi Minh City"
              onChange={(value) => setField("address", value)}
            />
            <TextField
              label={copy.fields.foundedYear}
              type="number"
              inputMode="numeric"
              value={draft.foundedYear === null ? "" : String(draft.foundedYear)}
              placeholder="2019"
              hint={copy.hints.founder}
              onChange={(value) =>
                setField("foundedYear", value === "" ? null : Number(value))
              }
            />
            <TextField
              label={copy.fields.teamSize}
              type="number"
              inputMode="numeric"
              value={draft.teamSize === null ? "" : String(draft.teamSize)}
              placeholder="24"
              hint={copy.hints.teamSize}
              onChange={(value) =>
                setField("teamSize", value === "" ? null : Number(value))
              }
            />
          </div>
        </SectionCard>

        <SectionCard
          title={copy.sections.social}
          description="Add each page with its platform and link, the same way a creator profile works."
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={draft.socials.length >= 9}
              onClick={() =>
                setField("socials", [
                  ...draft.socials,
                  { platform: COMPANY_SOCIAL_PLATFORMS[0], url: "" },
                ])
              }
            >
              <PlusIcon className="h-3.5 w-3.5" />
              Add social page
            </button>
          }
        >
          {draft.socials.length ? (
            <div className="space-y-2.5">
              {draft.socials.map((item, index) => (
                <div
                  key={`social-${index}`}
                  className="flex items-center gap-2 rounded-2xl border border-line bg-cream/60 p-2.5"
                >
                  <PlatformIcon platform={item.platform} />
                  <select
                    className="field w-[132px] shrink-0 py-2 text-[12.5px]"
                    value={item.platform}
                    aria-label="Platform"
                    onChange={(event) =>
                      updateSocial(index, { platform: event.target.value })
                    }
                  >
                    {COMPANY_SOCIAL_PLATFORMS.map((platform) => (
                      <option key={platform} value={platform}>
                        {platform}
                      </option>
                    ))}
                  </select>
                  <input
                    className="field min-w-0 flex-1 py-2 text-[12.5px]"
                    value={item.url}
                    maxLength={LIMITS.website}
                    placeholder="https://instagram.com/company"
                    aria-label={`${item.platform} link`}
                    onChange={(event) =>
                      updateSocial(index, { url: event.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove social page"
                    onClick={() =>
                      setField(
                        "socials",
                        draft.socials.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
              {copy.empty.social}
            </p>
          )}
        </SectionCard>

        {isBrand ? (
          <SectionCard title={copy.sections.brand}>
            <div className="space-y-5">
              <Field as="div" label={copy.fields.industries}>
                <ChipSelect
                  options={COMPANY_INDUSTRIES}
                  value={draft.industries}
                  onChange={(next) => setField("industries", next)}
                />
              </Field>

              <TextAreaField
                label={copy.fields.targetAudience}
                value={draft.targetAudience}
                maxLength={LIMITS.targetAudience}
                rows={4}
                placeholder="Women 22-34 in Ha Noi and Ho Chi Minh City who shop skincare on TikTok Shop."
                onChange={(value) => setField("targetAudience", value)}
              />

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="field-label mb-0">{copy.fields.storeLinks}</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={draft.storeLinks.length >= 10}
                    onClick={() =>
                      setField("storeLinks", [
                        ...draft.storeLinks,
                        { platform: STORE_PLATFORMS[0], url: "" },
                      ])
                    }
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    {copy.actions.addStore}
                  </button>
                </div>
                <p className="field-hint">{copy.hints.storeLinks}</p>

                <div className="mt-3 space-y-2.5">
                  {draft.storeLinks.map((item, index) => (
                    <div
                      key={`store-${index}`}
                      className="flex items-center gap-2 rounded-2xl border border-line bg-cream/60 p-2.5"
                    >
                      <PlatformIcon platform={item.platform} />
                      <select
                        className="field w-[150px] shrink-0 py-2 text-[12.5px]"
                        value={item.platform}
                        aria-label={copy.fields.storePlatform}
                        onChange={(event) =>
                          updateStore(index, { platform: event.target.value })
                        }
                      >
                        {STORE_PLATFORMS.map((platform) => (
                          <option key={platform} value={platform}>
                            {platform}
                          </option>
                        ))}
                      </select>
                      <input
                        className="field min-w-0 flex-1 py-2 text-[12.5px]"
                        value={item.url}
                        placeholder="https://shopee.vn/…"
                        aria-label={copy.fields.storeUrl}
                        onChange={(event) =>
                          updateStore(index, { url: event.target.value })
                        }
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t.profile.actions.remove}
                        onClick={() =>
                          setField(
                            "storeLinks",
                            draft.storeLinks.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <MediaUploader
                label={copy.fields.productMedia}
                hint={copy.hints.productMedia}
                items={draft.productMedia}
                onChange={(next: MediaItem[]) => setField("productMedia", next)}
              />
            </div>
          </SectionCard>
        ) : (
          <SectionCard title={copy.sections.agency}>
            <div className="space-y-5">
              <Field as="div" label={copy.fields.services}>
                <ChipSelect
                  options={AGENCY_SERVICES}
                  value={draft.services}
                  onChange={(next) => setField("services", next)}
                />
              </Field>
              <Field as="div" label={copy.fields.pricingModels}>
                <ChipSelect
                  options={AGENCY_PRICING_MODELS}
                  value={draft.pricingModels}
                  onChange={(next) => setField("pricingModels", next)}
                />
              </Field>
            </div>
          </SectionCard>
        )}

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-full border border-line bg-cream/90 px-4 py-3 shadow-lift backdrop-blur">
          <button
            type="submit"
            className="btn btn-primary btn-sm min-w-[10rem] flex-1 sm:flex-none"
            disabled={saving}
          >
            {saving
              ? t.profile.saving
              : isEdit
                ? copy.actions.save
                : copy.actions.create}
          </button>
          <Link
            href={backHref}
            className="btn btn-secondary btn-sm min-w-[7rem] flex-1 sm:flex-none"
          >
            {copy.actions.cancel}
          </Link>
        </div>
      </form>
    </PageShell>
  );
}
