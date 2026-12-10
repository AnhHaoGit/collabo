"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, MapPin, Plus, Sparkles } from "lucide-react";
import { CampaignHeader } from "@/components/campaign/CampaignHeader";
import {
  CampaignNav,
  SECTIONS,
  type SectionKey,
} from "@/components/campaign/CampaignNav";
import { CampaignSummary } from "@/components/campaign/CampaignSummary";
import { PublishModal } from "@/components/campaign/PublishModal";
import { ToastStack, type ToastMessage } from "@/components/campaign/ui";
import { OverviewSection } from "@/components/campaign/section/OverviewSection";
import { ProductsSection } from "@/components/campaign/section/ProductsSection";
import { GoalsSection } from "@/components/campaign/section/GoalsSection";
import { BudgetSection } from "@/components/campaign/section/BudgetSection";
import { CreativeSection } from "@/components/campaign/section/CreativeSection";
import { RequirementsSection } from "@/components/campaign/section/RequirementsSection";
import { TimelineSection } from "@/components/campaign/section/TimelineSection";
import { DocumentsSection } from "@/components/campaign/section/DocumentsSection";
import type { Campaign } from "@/types/campaign";
import "@/components/campaign/campaign.css";
import {
  createBlankCampaign,
  formatDate,
  formatVND,
  getCompletion,
  getSectionProgress,
  loadDraft,
  saveDraft,
} from "@/lib/campaign";

type SaveState = "saved" | "unsaved" | "saving";

let toastCounter = 0;

export default function CreateCampaignPage() {
  const [campaign, setCampaign] = useState<Campaign>(() => loadDraft());
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [active, setActive] = useState<SectionKey>("overview");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [published, setPublished] = useState(false);
  const campaignRef = useRef(campaign);
  useEffect(() => {
    campaignRef.current = campaign;
  }, [campaign]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const navigating = useRef(false);

  const completion = useMemo(() => getCompletion(campaign), [campaign]);
  const progress = useMemo(() => getSectionProgress(campaign), [campaign]);

  const pushToast = useCallback(
    (
      title: string,
      description?: string,
      tone: "success" | "info" = "success",
    ) => {
      const id = `toast_${++toastCounter}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, title, description, tone },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    [],
  );

  const dismissToast = (id: string) =>
    setToasts((prev) => prev.filter((t) => t.id !== id));

  const update = useCallback((patch: Partial<Campaign>) => {
    setCampaign((prev) => ({
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
    setSaveState("unsaved");
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((key) => delete next[key]);
      if (patch.startDate || patch.endDate) {
        delete next.startDate;
        delete next.endDate;
      }
      return next;
    });
  }, []);

  /* ------------------------------ auto save ------------------------------ */
  useEffect(() => {
    if (saveState !== "unsaved") return;
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      const ok = saveDraft(campaignRef.current);
      window.setTimeout(() => {
        setSaveState(ok ? "saved" : "unsaved");
      }, 260);
    }, 1300);
    return () => window.clearTimeout(timer);
  }, [campaign, saveState]);

  /* --------------------------- unsaved warning --------------------------- */
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (saveState === "unsaved") {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);

  /* ------------------------------ scrollspy ------------------------------ */
  useEffect(() => {
    const onScroll = () => {
      if (navigating.current) return;
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 80) {
        setActive(SECTIONS[SECTIONS.length - 1].key);
        return;
      }
      const line = 130;
      let current: SectionKey = SECTIONS[0].key;
      for (const section of SECTIONS) {
        const el = document.getElementById(section.key);
        if (el && el.getBoundingClientRect().top <= line) current = section.key;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navigate = (key: SectionKey) => {
    setActive(key);
    navigating.current = true;
    document
      .getElementById(key)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      navigating.current = false;
    }, 800);
  };

  /* -------------------------------- save -------------------------------- */
  const saveNow = () => {
    const ok = saveDraft(campaignRef.current);
    setSaveState(ok ? "saved" : "unsaved");
    if (ok) {
      pushToast("Draft saved", "Your campaign is stored in this browser.");
    } else {
      pushToast(
        "Draft not saved",
        "Browser storage is full. Remove a large file and try again.",
        "info",
      );
    }
  };

  /* ------------------------------ validation ----------------------------- */
  const validate = (c: Campaign) => {
    const next: Record<string, string> = {};
    if (!c.name.trim()) next.name = "Add a campaign name.";
    if (!c.description.trim())
      next.description = "Write a short description for creators.";
    if (!c.objective) next.objective = "Choose a campaign objective.";
    if (!c.category) next.category = "Choose a campaign category.";
    if (c.platforms.length === 0)
      next.platforms = "Select at least one platform.";
    if (!c.startDate) next.startDate = "Choose a start date.";
    if (!c.endDate) next.endDate = "Choose an end date.";
    else if (c.startDate && c.endDate < c.startDate)
      next.endDate = "End date must be after the start date.";
    if (c.budget.total < 0) next.total = "Budget cannot be negative.";
    return next;
  };

  const handlePublish = () => {
    const next = validate(campaign);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      navigate("overview");
      const count = Object.keys(next).length;
      pushToast(
        "A few fields need attention",
        `${count} required ${count === 1 ? "field is" : "fields are"} missing or invalid.`,
        "info",
      );
      return;
    }
    setConfirmOpen(true);
  };

  const confirmPublish = () => {
    const now = new Date().toISOString();
    const next: Campaign = {
      ...campaign,
      status: "active",
      publishedAt: now,
      updatedAt: now,
    };
    setCampaign(next);
    saveDraft(next);
    setSaveState("saved");
    setConfirmOpen(false);
    setErrors({});
    setPublished(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    pushToast(
      "Campaign published",
      "Your campaign is now Active and ready for creators.",
    );
  };

  const startAnother = () => {
    const blank = createBlankCampaign();
    setCampaign(blank);
    saveDraft(blank);
    setSaveState("saved");
    setErrors({});
    setPublished(false);
    setActive("overview");
    window.scrollTo({ top: 0 });
    pushToast(
      "New campaign started",
      "Your previous campaign is published and stays in the campaign list.",
    );
  };

  const sectionProps = { campaign, update, errors };

  return (
    <div className="campaign-page app-shell">
      <CampaignHeader
        saveState={saveState}
        onSaveDraft={saveNow}
        onPublish={handlePublish}
        published={published}
      />

      {published ? (
        <main className="success-wrap">
          <div className="success-card">
            <span className="success-icon">
              <Check size={26} strokeWidth={2.2} />
            </span>
            <span className="eyebrow">Campaign published</span>
            <h1>{campaign.name}</h1>
            <p className="success-desc">
              Your campaign is now <strong>Active</strong>. Agencies and
              selected creators can read the brief, requirements and timeline.
            </p>

            <div className="success-meta">
              <div>
                <span>Status</span>
                <strong className="success-status">
                  <span className="dot" /> Active
                </strong>
              </div>
              <div>
                <span>Published</span>
                <strong>
                  {formatDate(campaign.publishedAt ?? new Date().toISOString())}
                </strong>
              </div>
              <div>
                <span>Budget</span>
                <strong>
                  {campaign.budget.total > 0
                    ? formatVND(campaign.budget.total)
                    : "—"}
                </strong>
              </div>
              <div>
                <span>Deliverables</span>
                <strong>{campaign.creative.deliverables.length} items</strong>
              </div>
            </div>

            <div className="success-platforms">
              {campaign.platforms.map((platform) => (
                <span className="tag" key={platform}>
                  {platform}
                </span>
              ))}
              {campaign.location && (
                <span className="tag">
                  <MapPin size={11} /> {campaign.location}
                </span>
              )}
            </div>

            <div className="success-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  pushToast(
                    "Campaign list is not part of this build",
                    "This demo contains the Create Campaign page only. Your published campaign is saved in this browser.",
                    "info",
                  )
                }
              >
                Return to campaign list <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={startAnother}
              >
                <Plus size={15} /> Create another campaign
              </button>
            </div>
            <p className="success-foot">
              Tip: the published campaign is stored locally, so it survives a
              page reload.
            </p>
          </div>
        </main>
      ) : (
        <div className="workspace">
          <CampaignNav
            active={active}
            progress={progress}
            onNavigate={navigate}
          />

          <main className="campaign-main">
            <div className="main-intro">
              <div>
                <span className="eyebrow">Brand workspace</span>
                <h1>Create Campaign</h1>
                <p>
                  Build a brief that gives your agency and creators everything
                  they need to deliver.
                </p>
              </div>
              <div className="intro-meta">
                <span className="intro-progress-label">
                  {completion}% complete
                </span>
                <div className="progress-track intro-track">
                  <span
                    className="progress-fill"
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="main-card">
              <OverviewSection {...sectionProps} />
              <ProductsSection {...sectionProps} />
              <GoalsSection {...sectionProps} />
              <BudgetSection {...sectionProps} />
              <CreativeSection {...sectionProps} />
              <RequirementsSection {...sectionProps} />
              <TimelineSection {...sectionProps} />
              <DocumentsSection {...sectionProps} />

              <div className="form-footer">
                <div className="form-footer-note">
                  <Sparkles size={14} />
                  <span>
                    Drafts save in this browser. Publishing makes the campaign
                    visible to your agency and creators.
                  </span>
                </div>
                <div className="form-footer-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={saveNow}
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handlePublish}
                  >
                    Publish Campaign <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          </main>

          <CampaignSummary campaign={campaign} completion={completion} />
        </div>
      )}

      <PublishModal
        open={confirmOpen}
        campaign={campaign}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmPublish}
      />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
