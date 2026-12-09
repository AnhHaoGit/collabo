"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import { PlusIcon, TrashIcon } from "@/components/icons";
import {
  createEmptyKol,
  SOCIAL_PLATFORMS,
  type CampaignEntry,
  type KolFields,
  type PressEntry,
  type ProfileFields,
  type ProfileUser,
  type SocialLink,
  type VideoEntry,
} from "@/lib/profile";

type ProfileFormProps = {
  profile: ProfileUser;
  onCancel: () => void;
  onSaved: (profile: ProfileUser) => void;
};

export function ProfileForm({ profile, onCancel, onSaved }: ProfileFormProps) {
  const { update } = useSession();
  const isKol = profile.role === "kol";
  const isCompanySide = profile.role === "brand" || profile.role === "agency";

  const [draft, setDraft] = useState<ProfileFields>({
    displayName: profile.displayName ?? "",
    headline: profile.headline ?? "",
    bio: profile.bio ?? "",
    location: profile.location ?? "",
    phone: profile.phone ?? "",
    contactEmail: profile.contactEmail ?? "",
    website: profile.website ?? "",
    companyName: profile.companyName ?? "",
    companyRole: profile.companyRole ?? "",
    avatarUrl: profile.avatarUrl ?? "",
    kol: profile.kol ?? createEmptyKol(),
  });
  const [nicheText, setNicheText] = useState(
    (profile.kol?.niches ?? []).join(", "),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kol = draft.kol ?? createEmptyKol();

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

  function updateSocial(index: number, patch: Partial<SocialLink>) {
    setKol({
      socialLinks: kol.socialLinks.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  }

  function updateCampaign(index: number, patch: Partial<CampaignEntry>) {
    setKol({
      campaigns: kol.campaigns.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  }

  function updateVideo(index: number, patch: Partial<VideoEntry>) {
    setKol({
      videos: kol.videos.map((item, i) =>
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    const payload: ProfileFields = {
      ...draft,
      kol: isKol
        ? {
            ...kol,
            niches: nicheText
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          }
        : undefined,
    };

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
        setError(data.error ?? "We couldn't save your profile. Try again.");
        setSaving(false);
        return;
      }

      if (data.profile.avatarUrl) {
        await update?.({ user: { avatarUrl: data.profile.avatarUrl } }).catch(
          () => null,
        );
      }

      onSaved(data.profile);
    } catch {
      setError("Something went wrong. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-5">
      {error ? (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      ) : null}

      <section className="card p-6 sm:p-7">
        <h2 className="text-[14.5px] font-medium text-ink">Basics</h2>
        <p className="mt-1 text-[12.5px] text-ink-soft">
          This is what brands, agencies and creators see on your profile.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Display name">
            <input
              className="field"
              value={draft.displayName}
              maxLength={60}
              placeholder={profile.username}
              onChange={(event) => setField("displayName", event.target.value)}
            />
          </Field>

          <Field label="Headline">
            <input
              className="field"
              value={draft.headline}
              maxLength={90}
              placeholder="Beauty creator · Hà Nội"
              onChange={(event) => setField("headline", event.target.value)}
            />
          </Field>

          <Field label="Introduction" className="sm:col-span-2">
            <textarea
              className="field min-h-28 resize-y"
              value={draft.bio}
              maxLength={800}
              placeholder="A few lines about you, your content and the brands you work with."
              onChange={(event) => setField("bio", event.target.value)}
            />
          </Field>

          <Field label="Location">
            <input
              className="field"
              value={draft.location}
              maxLength={80}
              placeholder="Hồ Chí Minh City"
              onChange={(event) => setField("location", event.target.value)}
            />
          </Field>

          <Field label="Avatar image link" hint="Leave empty to keep the current photo.">
            <input
              className="field"
              value={draft.avatarUrl}
              maxLength={500}
              placeholder="https://…"
              onChange={(event) => setField("avatarUrl", event.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="card p-6 sm:p-7">
        <h2 className="text-[14.5px] font-medium text-ink">Contact</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Contact email">
            <input
              type="email"
              className="field"
              value={draft.contactEmail}
              maxLength={160}
              placeholder="hello@studio.vn"
              onChange={(event) =>
                setField("contactEmail", event.target.value)
              }
            />
          </Field>

          <Field label="Phone">
            <input
              className="field"
              value={draft.phone}
              maxLength={40}
              placeholder="+84 …"
              onChange={(event) => setField("phone", event.target.value)}
            />
          </Field>

          <Field label="Website" className="sm:col-span-2">
            <input
              className="field"
              value={draft.website}
              maxLength={500}
              placeholder="https://your-site.vn"
              onChange={(event) => setField("website", event.target.value)}
            />
          </Field>
        </div>
      </section>

      {isCompanySide ? (
        <section className="card p-6 sm:p-7">
          <h2 className="text-[14.5px] font-medium text-ink">Work</h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Company">
              <input
                className="field"
                value={draft.companyName}
                maxLength={80}
                placeholder="Company name"
                onChange={(event) =>
                  setField("companyName", event.target.value)
                }
              />
            </Field>

            <Field label="Your role there">
              <input
                className="field"
                value={draft.companyRole}
                maxLength={80}
                placeholder="Marketing manager"
                onChange={(event) =>
                  setField("companyRole", event.target.value)
                }
              />
            </Field>
          </div>
        </section>
      ) : null}

      {isKol ? (
        <>
          <section className="card p-6 sm:p-7">
            <h2 className="text-[14.5px] font-medium text-ink">
              Creator details
            </h2>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              These fields show only on KOL profiles.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Followers">
                <input
                  type="number"
                  min={0}
                  className="field"
                  value={kol.followers ?? ""}
                  placeholder="125000"
                  onChange={(event) =>
                    setKol({
                      followers:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                />
              </Field>

              <Field label="Niches" hint="Separate each niche with a comma.">
                <input
                  className="field"
                  value={nicheText}
                  placeholder="Beauty, Skincare, Lifestyle"
                  onChange={(event) => setNicheText(event.target.value)}
                />
              </Field>
            </div>
          </section>

          <section className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-medium text-ink">
                  Social links
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-soft">
                  Add one row for each platform.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setKol({
                    socialLinks: [
                      ...kol.socialLinks,
                      { platform: "Instagram", url: "" },
                    ],
                  })
                }
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add link
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {kol.socialLinks.map((link, index) => (
                <div
                  key={`social-${index}`}
                  className="grid gap-2 sm:grid-cols-[160px_1fr_auto]"
                >
                  <select
                    className="field"
                    value={link.platform}
                    aria-label="Platform"
                    onChange={(event) =>
                      updateSocial(index, { platform: event.target.value })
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
                    value={link.url}
                    placeholder="https://tiktok.com/@you"
                    aria-label="Profile link"
                    onChange={(event) =>
                      updateSocial(index, { url: event.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove link"
                    onClick={() =>
                      setKol({
                        socialLinks: kol.socialLinks.filter(
                          (_, i) => i !== index,
                        ),
                      })
                    }
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-medium text-ink">
                  Campaigns joined
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-soft">
                  Show the campaigns you worked on.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setKol({
                    campaigns: [
                      ...kol.campaigns,
                      { name: "", brand: "", year: "" },
                    ],
                  })
                }
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add campaign
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {kol.campaigns.map((campaign, index) => (
                <div
                  key={`campaign-${index}`}
                  className="grid gap-2 sm:grid-cols-[1.4fr_1fr_90px_auto]"
                >
                  <input
                    className="field"
                    value={campaign.name}
                    placeholder="Campaign name"
                    aria-label="Campaign name"
                    onChange={(event) =>
                      updateCampaign(index, { name: event.target.value })
                    }
                  />
                  <input
                    className="field"
                    value={campaign.brand}
                    placeholder="Brand"
                    aria-label="Brand"
                    onChange={(event) =>
                      updateCampaign(index, { brand: event.target.value })
                    }
                  />
                  <input
                    className="field"
                    value={campaign.year}
                    placeholder="Year"
                    aria-label="Year"
                    onChange={(event) =>
                      updateCampaign(index, { year: event.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove campaign"
                    onClick={() =>
                      setKol({
                        campaigns: kol.campaigns.filter(
                          (_, i) => i !== index,
                        ),
                      })
                    }
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-medium text-ink">
                  Sample videos
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-soft">
                  Links to your best clips.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setKol({ videos: [...kol.videos, { title: "", url: "" }] })
                }
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add video
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {kol.videos.map((video, index) => (
                <div
                  key={`video-${index}`}
                  className="grid gap-2 sm:grid-cols-[1fr_1.3fr_auto]"
                >
                  <input
                    className="field"
                    value={video.title}
                    placeholder="Video title"
                    aria-label="Video title"
                    onChange={(event) =>
                      updateVideo(index, { title: event.target.value })
                    }
                  />
                  <input
                    className="field"
                    value={video.url}
                    placeholder="https://…"
                    aria-label="Video link"
                    onChange={(event) =>
                      updateVideo(index, { url: event.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove video"
                    onClick={() =>
                      setKol({
                        videos: kol.videos.filter((_, i) => i !== index),
                      })
                    }
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-medium text-ink">
                  Press & mentions
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-soft">
                  Articles that mention you.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setKol({
                    press: [
                      ...kol.press,
                      { title: "", source: "", url: "" },
                    ],
                  })
                }
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add article
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {kol.press.map((item, index) => (
                <div
                  key={`press-${index}`}
                  className="grid gap-2 sm:grid-cols-[1.3fr_0.8fr_1.3fr_auto]"
                >
                  <input
                    className="field"
                    value={item.title}
                    placeholder="Article title"
                    aria-label="Article title"
                    onChange={(event) =>
                      updatePress(index, { title: event.target.value })
                    }
                  />
                  <input
                    className="field"
                    value={item.source}
                    placeholder="Source"
                    aria-label="Source"
                    onChange={(event) =>
                      updatePress(index, { source: event.target.value })
                    }
                  />
                  <input
                    className="field"
                    value={item.url}
                    placeholder="https://…"
                    aria-label="Article link"
                    onChange={(event) =>
                      updatePress(index, { url: event.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove article"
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
          </section>
        </>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint block">{hint}</span> : null}
    </label>
  );
}
