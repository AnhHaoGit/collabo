"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  BuildingIcon,
  PlusIcon,
} from "@/components/icons";
import { PageShell } from "@/components/ui";
import type { CompanyView } from "@/lib/company-types";
import {
  COMPANY_KINDS,
  type CompanyFields,
  type CompanyKind,
} from "@/lib/profile";

const EMPTY_COMPANY: CompanyFields = {
  name: "",
  kind: "brand",
  industry: "",
  tagline: "",
  description: "",
  website: "",
  email: "",
  phone: "",
  address: "",
  logoUrl: "",
};

export function CompanyForm({ companyId }: { companyId?: string }) {
  const router = useRouter();
  const isEdit = Boolean(companyId);
  const [draft, setDraft] = useState<CompanyFields>(EMPTY_COMPANY);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!companyId) {
      return;
    }

    let active = true;

    async function load() {
      try {
        const response = await fetch(`/api/companies/${companyId}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as {
          company?: CompanyView;
          error?: string;
        };

        if (!active) {
          return;
        }

        if (!response.ok || !data.company) {
          setError(data.error ?? "We couldn't load this company.");
          setLoading(false);
          return;
        }

        if (data.company.myRole !== "admin") {
          setError("Only company admins can edit this profile.");
          setLoading(false);
          return;
        }

        const company = data.company;
        setDraft({
          name: company.name,
          kind: company.kind,
          industry: company.industry,
          tagline: company.tagline,
          description: company.description,
          website: company.website,
          email: company.email,
          phone: company.phone,
          address: company.address,
          logoUrl: company.logoUrl,
        });
        setLoading(false);
      } catch {
        if (active) {
          setError("Something went wrong. Please reload the page.");
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [companyId]);

  function setField<K extends keyof CompanyFields>(
    key: K,
    value: CompanyFields[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(
        isEdit ? `/api/companies/${companyId}` : "/api/companies",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      );

      const data = (await response.json().catch(() => ({}))) as {
        company?: CompanyView;
        error?: string;
      };

      if (!response.ok || !data.company) {
        setError(data.error ?? "We couldn't save this company. Try again.");
        setSaving(false);
        return;
      }

      router.push(`/app/companies/${data.company.id}`);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setSaving(false);
    }
  }

  return (
    <PageShell>
      <Link
        href="/app/profile"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Back to profile
      </Link>

      <header className="mt-5 mb-8">
        <p className="eyebrow">Company profile</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="icon-chip">
            <BuildingIcon className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h1 className="text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.15rem]">
              {isEdit ? "Edit company profile" : "Create a company profile"}
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              You become the admin of this profile and can add your team later.
            </p>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="h-80 animate-pulse rounded-panel bg-white/50" />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error ? (
            <p role="alert" className="alert alert-error">
              {error}
            </p>
          ) : null}

          <section className="card p-6 sm:p-7">
            <h2 className="text-[14.5px] font-medium text-ink">
              Company details
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Company name">
                <input
                  className="field"
                  value={draft.name}
                  maxLength={80}
                  placeholder="Glow Lab Vietnam"
                  required
                  onChange={(event) => setField("name", event.target.value)}
                />
              </Field>

              <Field label="Company type">
                <select
                  className="field"
                  value={draft.kind}
                  onChange={(event) =>
                    setField("kind", event.target.value as CompanyKind)
                  }
                >
                  {COMPANY_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {kind === "brand" ? "Brand" : "Agency"}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Industry">
                <input
                  className="field"
                  value={draft.industry}
                  maxLength={60}
                  placeholder="Beauty & skincare"
                  onChange={(event) =>
                    setField("industry", event.target.value)
                  }
                />
              </Field>

              <Field label="Tagline">
                <input
                  className="field"
                  value={draft.tagline}
                  maxLength={120}
                  placeholder="Clean skincare for Vietnam"
                  onChange={(event) =>
                    setField("tagline", event.target.value)
                  }
                />
              </Field>

              <Field label="About" className="sm:col-span-2">
                <textarea
                  className="field min-h-28 resize-y"
                  value={draft.description}
                  maxLength={800}
                  placeholder="What the company does and the campaigns it runs."
                  onChange={(event) =>
                    setField("description", event.target.value)
                  }
                />
              </Field>

              <Field
                label="Logo image link"
                hint="Leave empty to show the company initials."
              >
                <input
                  className="field"
                  value={draft.logoUrl}
                  maxLength={500}
                  placeholder="https://…"
                  onChange={(event) =>
                    setField("logoUrl", event.target.value)
                  }
                />
              </Field>
            </div>
          </section>

          <section className="card p-6 sm:p-7">
            <h2 className="text-[14.5px] font-medium text-ink">Contact</h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Company email">
                <input
                  type="email"
                  className="field"
                  value={draft.email}
                  maxLength={160}
                  placeholder="hello@company.vn"
                  onChange={(event) => setField("email", event.target.value)}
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

              <Field label="Website">
                <input
                  className="field"
                  value={draft.website}
                  maxLength={500}
                  placeholder="https://company.vn"
                  onChange={(event) => setField("website", event.target.value)}
                />
              </Field>

              <Field label="Address">
                <input
                  className="field"
                  value={draft.address}
                  maxLength={160}
                  placeholder="District 1, Hồ Chí Minh City"
                  onChange={(event) => setField("address", event.target.value)}
                />
              </Field>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <PlusIcon className="h-4 w-4" />
              {saving
                ? "Saving…"
                : isEdit
                  ? "Save changes"
                  : "Create company profile"}
            </button>
            <Link href="/app/profile" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </PageShell>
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
