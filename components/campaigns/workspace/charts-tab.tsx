"use client";

import { BarChart3 } from "lucide-react";
import { EmptyBox, type TabProps } from "@/components/campaigns/workspace/shared";

/** Placeholder: the charts are specified separately. */
export function ChartsTab({ go }: TabProps) {
  return (
    <EmptyBox icon={<BarChart3 className="h-5 w-5" />} title="Charts are coming soon" text="Campaign results, payments and progress will be charted here.">
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => go("overview")}>Back to overview</button>
    </EmptyBox>
  );
}
