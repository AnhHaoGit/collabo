"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useSession } from "next-auth/react";
import { ChipSelect } from "@/components/form/chip-select";
import {
  Field,
  SelectField,
  SectionCard,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { PhoneField } from "@/components/form/phone-field";
import { MediaUploader, UploadField } from "@/components/form/upload";
import { ArrowLeftIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { PlatformIcon } from "@/components/platform-icon";
import { usePreferences } from "@/components/preferences";
import { PageShell } from "@/components/ui";
import type { CompanyView } from "@/lib/company-types";
import {
  AGE_RANGES,
  AVAILABILITY_OPTIONS,
  CONTENT_FORMATS,
  GENDERS,
  LANGUAGES,
  LIMITS,
  NICHES,
  PAYMENT_TYPES,
  SOCIAL_PLATFORMS,
  STAFF_JOBS,
  timezoneSelectOptions,
  createEmptyKol,
  createEmptyProfile,
  createEmptyStaff,
  splitPhone,
  type KolFields,
  type MediaItem,
  type PressEntry,
  type ProfileFields,
  type ProfileUser,
  type SocialStat,
  type WorkEntry,
  parseProfileFields,
} from "@/lib/profile";

export function ProfileForm() {
  const router = useRouter();
  const { t } = usePreferences();
  const copy = t.profile;
  const { update } = useSession();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [draft, setDraft] = useState<ProfileFields>(createEmptyProfile());
  const [phone, setPhone] = useState({ country: "VN", digits: "" });
  const [companies, setCompanies] = useState<CompanyView[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        const data = (await response.json().catch(() => ({}))) as {
          profile?: ProfileUser;
          companies?: CompanyView[];
          error?: string;
        };

        if (!active) {
          return;
        }

        if (!response.ok || !data.profile) {
          setError(data.error ?? t.toast.loadFailed);
          setLoading(false);
          return;
        }

        const next = data.profile;
        setProfile(next);
        setCompanies(data.companies ?? []);
        setDraft({
          bio: next.bio ?? "",
          headline: next.headline ?? "",
          location: next.location ?? "",
          phone: next.phone ?? "",
          phoneCountry: next.phoneCountry ?? "VN",
          contactEmail: next.contactEmail ?? "",
          website: next.website ?? "",
          linkedinUrl: next.linkedinUrl ?? "",
          status: next.status ?? "active",
          timezone: next.timezone ?? "Asia/Ho_Chi_Minh",
          avatarUrl: next.avatarUrl ?? "",
          kol: { ...createEmptyKol(), ...(next.kol ?? {}) },
          staff: { ...createEmptyStaff(), ...(next.staff ?? {}) },
        });
        const parts = splitPhone(next.phone ?? "", next.phoneCountry ?? "VN");
        setPhone({ country: parts.country, digits: parts.digits });
        setLoading(false);
      } catch {
        if (active) {
          setError(t.toast.loadFailed);
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [t.toast.loadFailed]);

  const isKol = profile?.role === "kol";
  const isStaff = profile?.role === "brand" || profile?.role === "agency";

  const kol = draft.kol ?? createEmptyKol();
  const staff = draft.staff ?? createEmptyStaff();

  function setField<K extends keyof ProfileFields>(
    key: K,
    value: ProfileFields[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function setKol(patch: Partial<KolFields>) {
    setDraft((prev) => ({
      ...prev,
      kol: { ...(prev.kol ?? createEmptyKol()), ...patch },
    }));
  }

  function setStaff(patch: Partial<ReturnType<typeof createEmptyStaff>>) {
    setDraft((prev) => ({
      ...prev,
      staff: { ...(prev.staff ?? createEmptyStaff()), ...patch },
    }));
  }

  function updatePlatform(index: number, patch: Partial<SocialStat>) {
    setKol({
      platforms: kol.platforms.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  }

  function updatePress(index: number, patch: Partial<PressEntry>) {
    setKol({
      press: kol.press.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  }

  function updateWork(index: number, patch: Partial<WorkEntry>) {
    setStaff({
      workHistory: staff.workHistory.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    const payload: ProfileFields = {
      ...draft,
      phone: phone.digits,
      phoneCountry: phone.country,
      kol: isKol ? kol : undefined,
      staff: isStaff ? staff : undefined,
    };

    /* Same checks as the server, so mistakes show up before the request. */
    const check = parseProfileFields(payload);
    if (check.error) {
      setError(check.error);
      toast.error(check.error);
      setSaving(false);
      return;
    }

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        profile?: ProfileUser;
        error?: string;
      };

      if (!response.ok || !data.profile) {
        setError(data.error ?? t.toast.saveFailed);
        toast.error(data.error ?? t.toast.saveFailed);
        setSaving(false);
        return;
      }

      if (data.profile.avatarUrl) {
        await update?.({ user: { avatarUrl: data.profile.avatarUrl } }).catch(
          () => null,
        );
      }

      toast.success(t.toast.profileSaved);
      router.push("/app/profile");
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

  if (!profile) {
    return (
      <PageShell>
        <p role="alert" className="alert alert-error">
          {error ?? t.toast.loadFailed}
        </p>
        <Link href="/app/profile" className="btn btn-secondary mt-4">
          {copy.back}
        </Link>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Link
        href="/app/profile"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {copy.back}
      </Link>

      <header className="mb-8 mt-5">
        <p className="eyebrow">{copy.eyebrow}</p>
        <h1 className="mt-3 text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.15rem]">
          {copy.editTitle}
        </h1>
        <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-ink-soft">
          {copy.editLead}
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error ? (
          <p role="alert" className="alert alert-error">
            {error}
          </p>
        ) : null}

        <SectionCard
          title={copy.sections.details}
          description={`@${profile.username} · ${profile.email}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={copy.fields.headline}
              value={draft.headline}
              maxLength={LIMITS.headline}
              placeholder="Beauty creator · Hà Nội"
              onChange={(value) => setField("headline", value)}
              className="sm:col-span-2"
            />

            <TextAreaField
              label={copy.fields.bio}
              value={draft.bio}
              maxLength={LIMITS.bio}
              placeholder={copy.bioFallbackKol}
              onChange={(value) => setField("bio", value)}
              className="sm:col-span-2"
            />

            <TextField
              label={copy.fields.location}
              value={draft.location}
              maxLength={LIMITS.location}
              placeholder="Hồ Chí Minh City"
              onChange={(value) => setField("location", value)}
            />

            <SelectField
              label={copy.fields.timezone}
              value={draft.timezone}
              onChange={(value) => setField("timezone", value)}
              options={timezoneSelectOptions()}
            />

            <SelectField
              label={copy.fields.status}
              value={draft.status}
              onChange={(value) => setField("status", value)}
              options={[
                { value: "active", label: copy.status.active },
                { value: "inactive", label: copy.status.inactive },
              ]}
            />

            {isKol ? (
              <Field
                as="div"
                label={copy.fields.languages}
                hint="Pick every language you create in."
              >
                <ChipSelect
                  options={LANGUAGES}
                  value={kol.languages}
                  onChange={(next) => setKol({ languages: next })}
                />
              </Field>
            ) : null}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <UploadField
              label={copy.fields.avatar}
              kind="image"
              shape="avatar"
              value={draft.avatarUrl}
              onChange={(url) => setField("avatarUrl", url)}
              hint={copy.hints.media}
            />
            {isKol ? (
              <UploadField
                label={copy.fields.cover}
                kind="image"
                shape="cover"
                value={kol.coverUrl}
                onChange={(url) => setKol({ coverUrl: url })}
                hint={copy.hints.media}
              />
            ) : null}
          </div>
        </SectionCard>

        <SectionCard title={copy.sections.contact}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={copy.fields.contactEmail}
              type="email"
              value={draft.contactEmail}
              maxLength={LIMITS.contactEmail}
              placeholder="hello@studio.vn"
              onChange={(value) => setField("contactEmail", value)}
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
              placeholder="https://your-site.vn"
              onChange={(value) => setField("website", value)}
            />
            <TextField
              label={copy.fields.linkedin}
              value={draft.linkedinUrl}
              maxLength={LIMITS.website}
              placeholder="https://linkedin.com/in/you"
              onChange={(value) => setField("linkedinUrl", value)}
            />
          </div>
        </SectionCard>

        {isKol ? (
          <>
            <SectionCard
              title={copy.sections.creator}
              description="These details show only on creator profiles."
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <SelectField
                  label={copy.fields.gender}
                  value={kol.gender}
                  onChange={(value) => setKol({ gender: value })}
                  options={GENDERS.map((item) => ({
                    value: item.value,
                    label: copy.gender[item.value],
                  }))}
                />
                <SelectField
                  label={copy.fields.paymentType}
                  value={kol.paymentType}
                  onChange={(value) => setKol({ paymentType: value })}
                  options={PAYMENT_TYPES.map((item) => ({
                    value: item.value,
                    label: copy.payment[item.value],
                  }))}
                />
                <SelectField
                  label={copy.fields.availability}
                  value={kol.availability}
                  onChange={(value) => setKol({ availability: value })}
                  options={AVAILABILITY_OPTIONS.map((item) => ({
                    value: item.value,
                    label: copy.availability[item.value],
                  }))}
                />
                <TextField
                  label={copy.fields.leadTime}
                  type="number"
                  inputMode="numeric"
                  value={kol.leadTimeDays === null ? "" : String(kol.leadTimeDays)}
                  onChange={(value) =>
                    setKol({
                      leadTimeDays: value === "" ? null : Math.max(0, Number(value)),
                    })
                  }
                />
              </div>

              <p className="mt-4 rounded-2xl border border-line bg-cream/70 px-4 py-3 text-[12px] leading-relaxed text-ink-soft">
                Managing agency is set by the agency on their side. You do not
                fill it in here.
              </p>

              <div className="mt-5 space-y-5">
                <Field as="div" label={copy.fields.niches}>
                  <ChipSelect
                    options={NICHES}
                    value={kol.niches}
                    onChange={(next) => setKol({ niches: next })}
                  />
                </Field>
                <Field as="div" label={copy.fields.contentFormats}>
                  <ChipSelect
                    options={CONTENT_FORMATS}
                    value={kol.contentFormats}
                    onChange={(next) => setKol({ contentFormats: next })}
                  />
                </Field>
                <Field as="div" label={copy.fields.audienceAges}>
                  <ChipSelect
                    options={AGE_RANGES}
                    value={kol.audienceAges}
                    onChange={(next) => setKol({ audienceAges: next })}
                  />
                </Field>
                <Field
                  as="div"
                  label={copy.fields.rejectedIndustries}
                  hint="Brands from these industries should not send booking requests."
                >
                  <ChipSelect
                    options={NICHES}
                    value={kol.rejectedIndustries}
                    onChange={(next) => setKol({ rejectedIndustries: next })}
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard
              title={copy.sections.platforms}
              description={copy.hints.platforms}
              action={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={kol.platforms.length >= 6}
                  onClick={() =>
                    setKol({
                      platforms: [
                        ...kol.platforms,
                        {
                          platform: "Instagram",
                          url: "",
                          followers: null,
                          avgLikes: null,
                          avgViews: null,
                          avgComments: null,
                          postsPerWeek: null,
                          updatedAt: "",
                        },
                      ],
                    })
                  }
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  {copy.actions.addPlatform}
                </button>
              }
            >
              {kol.platforms.length ? (
                <div className="space-y-4">
                  {kol.platforms.map((item, index) => (
                    <div
                      key={`platform-${index}`}
                      className="rounded-2xl border border-line bg-cream/60 p-4"
                    >
                      <div className="grid gap-3 sm:grid-cols-[auto_150px_1fr_auto] sm:items-center">
                        <PlatformIcon
                          platform={item.platform}
                          className="hidden h-10 w-10 sm:grid"
                        />
                        <select
                          className="field"
                          value={item.platform}
                          aria-label={copy.fields.platform}
                          onChange={(event) =>
                            updatePlatform(index, { platform: event.target.value })
                          }
                        >
                          {SOCIAL_PLATFORMS.map((platform) => (
                            <option key={platform} value={platform}>
                              {platform}
                            </option>
                          ))}
                        </select>
                        <input
                          className="field"
                          value={item.url}
                          placeholder="https://tiktok.com/@you"
                          aria-label={copy.fields.url}
                          onChange={(event) =>
                            updatePlatform(index, { url: event.target.value })
                          }
                        />
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={copy.actions.remove}
                          onClick={() =>
                            setKol({
                              platforms: kol.platforms.filter(
                                (_, i) => i !== index,
                              ),
                            })
                          }
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                        <NumberInput
                          label={copy.fields.followers}
                          value={item.followers}
                          onChange={(value) => updatePlatform(index, { followers: value })}
                        />
                        <NumberInput
                          label={copy.fields.avgLikes}
                          value={item.avgLikes}
                          onChange={(value) => updatePlatform(index, { avgLikes: value })}
                        />
                        <NumberInput
                          label={copy.fields.avgViews}
                          value={item.avgViews}
                          onChange={(value) => updatePlatform(index, { avgViews: value })}
                        />
                        <NumberInput
                          label={copy.fields.avgComments}
                          value={item.avgComments}
                          onChange={(value) =>
                            updatePlatform(index, { avgComments: value })
                          }
                        />
                        <NumberInput
                          label={copy.fields.postsPerWeek}
                          value={item.postsPerWeek}
                          onChange={(value) =>
                            updatePlatform(index, { postsPerWeek: value })
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
                  {copy.empty.platforms}
                </p>
              )}
            </SectionCard>

            <SectionCard
              title={copy.sections.cv}
              action={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setKol({ cvLinks: [...kol.cvLinks, ""] })}
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  {copy.actions.addCv}
                </button>
              }
            >
              {kol.cvLinks.length ? (
                <div className="space-y-3">
                  {kol.cvLinks.map((link, index) => (
                    <div key={`cv-${index}`} className="flex gap-2">
                      <input
                        className="field"
                        value={link}
                        placeholder="https://drive.google.com/…"
                        aria-label={copy.fields.cvLinks}
                        onChange={(event) =>
                          setKol({
                            cvLinks: kol.cvLinks.map((item, i) =>
                              i === index ? event.target.value : item,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={copy.actions.remove}
                        onClick={() =>
                          setKol({
                            cvLinks: kol.cvLinks.filter((_, i) => i !== index),
                          })
                        }
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
                  {copy.empty.cv}
                </p>
              )}
            </SectionCard>

            <SectionCard
              title={copy.sections.press}
              action={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setKol({
                      press: [...kol.press, { title: "", source: "", url: "" }],
                    })
                  }
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  {copy.actions.addPress}
                </button>
              }
            >
              {kol.press.length ? (
                <div className="space-y-3">
                  {kol.press.map((item, index) => (
                    <div
                      key={`press-${index}`}
                      className="grid gap-2 sm:grid-cols-[1.3fr_0.8fr_1.3fr_auto]"
                    >
                      <input
                        className="field"
                        value={item.title}
                        maxLength={LIMITS.pressTitle}
                        placeholder={copy.fields.pressTitle}
                        aria-label={copy.fields.pressTitle}
                        onChange={(event) =>
                          updatePress(index, { title: event.target.value })
                        }
                      />
                      <input
                        className="field"
                        value={item.source}
                        placeholder={copy.fields.pressSource}
                        aria-label={copy.fields.pressSource}
                        onChange={(event) =>
                          updatePress(index, { source: event.target.value })
                        }
                      />
                      <input
                        className="field"
                        value={item.url}
                        placeholder="https://…"
                        aria-label={copy.fields.pressUrl}
                        onChange={(event) =>
                          updatePress(index, { url: event.target.value })
                        }
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={copy.actions.remove}
                        onClick={() =>
                          setKol({
                            press: kol.press.filter((_, i) => i !== index),
                          })
                        }
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
                  {copy.empty.press}
                </p>
              )}
            </SectionCard>

            <SectionCard title={copy.sections.media}>
              <MediaUploader
                label={copy.fields.featured}
                hint={copy.hints.media}
                items={kol.featured}
                onChange={(next: MediaItem[]) => setKol({ featured: next })}
              />
            </SectionCard>
          </>
        ) : null}

        {isStaff ? (
          <>
            <SectionCard title={copy.sections.work}>
              <Field
                as="div"
                label={copy.fields.jobTitle}
                hint="Pick the jobs you do now. You can pick more than one."
              >
                <ChipSelect
                  options={STAFF_JOBS}
                  value={staff.jobs}
                  onChange={(next) => setStaff({ jobs: next })}
                />
              </Field>

              <div className="mt-5">
                <p className="field-label">{copy.sections.companies}</p>
                {companies.length ? (
                  <ul className="flex flex-wrap gap-2">
                    {companies.map((company) => (
                      <li key={company.id}>
                        <Link
                          href={`/app/companies/${company.id}`}
                          className="chip"
                        >
                          {company.name}
                          <span className="ml-1.5 text-[10.5px] text-ink-faint">
                            {company.myRole === "admin" ? "Admin" : "Member"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-ink-faint">
                    {copy.empty.companiesMember}
                  </p>
                )}
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-faint">
                  This list is set by the system when a brand or agency adds you
                  to its team. You do not edit it here.
                </p>
              </div>
            </SectionCard>

            <SectionCard
              title={copy.sections.workHistory}
              action={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setStaff({
                      workHistory: [
                        ...staff.workHistory,
                        {
                          company: "",
                          role: "",
                          startYear: "",
                          endYear: "",
                          isCurrent: false,
                        },
                      ],
                    })
                  }
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  {copy.actions.addWork}
                </button>
              }
            >
              {staff.workHistory.length ? (
                <div className="space-y-3">
                  {staff.workHistory.map((item, index) => (
                    <div
                      key={`work-${index}`}
                      className="rounded-2xl border border-line bg-cream/60 p-4"
                    >
                      <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr_90px_90px_auto]">
                        <input
                          className="field"
                          value={item.company}
                          maxLength={LIMITS.workCompany}
                          placeholder={copy.fields.workCompany}
                          aria-label={copy.fields.workCompany}
                          onChange={(event) =>
                            updateWork(index, { company: event.target.value })
                          }
                        />
                        <input
                          className="field"
                          value={item.role}
                          maxLength={LIMITS.workRole}
                          placeholder={copy.fields.workRole}
                          aria-label={copy.fields.workRole}
                          onChange={(event) =>
                            updateWork(index, { role: event.target.value })
                          }
                        />
                        <input
                          className="field"
                          value={item.startYear}
                          maxLength={4}
                          placeholder={copy.fields.startYear}
                          aria-label={copy.fields.startYear}
                          onChange={(event) =>
                            updateWork(index, {
                              startYear: event.target.value.replace(/\D/g, ""),
                            })
                          }
                        />
                        <input
                          className="field"
                          value={item.endYear}
                          maxLength={4}
                          placeholder={copy.fields.endYear}
                          aria-label={copy.fields.endYear}
                          disabled={item.isCurrent}
                          onChange={(event) =>
                            updateWork(index, {
                              endYear: event.target.value.replace(/\D/g, ""),
                            })
                          }
                        />
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={copy.actions.remove}
                          onClick={() =>
                            setStaff({
                              workHistory: staff.workHistory.filter(
                                (_, i) => i !== index,
                              ),
                            })
                          }
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                      <label className="mt-2 inline-flex items-center gap-2 text-[12px] text-ink-soft">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--color-sage)]"
                          checked={item.isCurrent}
                          onChange={(event) =>
                            updateWork(index, {
                              isCurrent: event.target.checked,
                              endYear: event.target.checked ? "" : item.endYear,
                            })
                          }
                        />
                        {copy.fields.current}
                      </label>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-sand/70 bg-cream/60 px-4 py-5 text-[12.5px] text-ink-soft">
                  {copy.empty.workHistory}
                </p>
              )}
            </SectionCard>
          </>
        ) : null}

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-full border border-line bg-cream/90 px-4 py-3 shadow-lift backdrop-blur">
          <button
            type="submit"
            className="btn btn-primary btn-sm min-w-[9rem] flex-1 sm:flex-none"
            disabled={saving}
          >
            {saving ? copy.saving : copy.save}
          </button>
          <Link
            href="/app/profile"
            className="btn btn-secondary btn-sm min-w-[7rem] flex-1 sm:flex-none"
          >
            {copy.cancel}
          </Link>
        </div>
      </form>
    </PageShell>
  );
}

function NumberInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <label className="block">
      <span className="meta-label mb-1.5">
        {label}
      </span>
      <input
        className="field py-2 text-[12.5px]"
        type="number"
        min={0}
        inputMode="numeric"
        value={value === null ? "" : value}
        onChange={(event) =>
          onChange(event.target.value === "" ? null : Number(event.target.value))
        }
      />
    </label>
  );
}
