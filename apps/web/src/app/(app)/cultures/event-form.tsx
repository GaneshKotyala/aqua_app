"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import type { ActionState } from "@/lib/actions/state";
import { CULTURE_EVENT_TYPES } from "@/lib/roles";

type F = { key: string; label: string; type?: "number" | "text" | "bool"; step?: string };
const FIELDS: Record<string, F[]> = {
  pond_preparation: [{ key: "method", label: "Method", type: "text" }, { key: "lime_kg", label: "Lime (kg)", type: "number" }],
  water_preparation: [{ key: "salinity_ppt", label: "Salinity (ppt)", type: "number" }, { key: "ph", label: "pH", type: "number", step: "0.1" }],
  seed_stocking: [{ key: "pl_stage", label: "PL stage", type: "text" }, { key: "seed_count", label: "Seed count", type: "number" }, { key: "pcr_tested", label: "PCR tested (disease free)", type: "bool" }],
  water_quality: [
    { key: "ph", label: "pH", type: "number", step: "0.1" }, { key: "do_mg_l", label: "DO (mg/L)", type: "number", step: "0.1" },
    { key: "salinity_ppt", label: "Salinity (ppt)", type: "number" }, { key: "temperature_c", label: "Temp (°C)", type: "number", step: "0.1" },
    { key: "ammonia_mg_l", label: "Ammonia (mg/L)", type: "number", step: "0.01" },
  ],
  growth_sampling: [{ key: "abw_g", label: "Avg body weight (g)", type: "number", step: "0.1" }, { key: "survival_pct", label: "Est. survival (%)", type: "number" }],
  feed: [{ key: "brand", label: "Feed brand", type: "text" }, { key: "quantity_kg", label: "Quantity (kg)", type: "number" }, { key: "fcr", label: "FCR", type: "number", step: "0.01" }],
  mortality: [{ key: "estimated_count", label: "Estimated count", type: "number" }, { key: "cause", label: "Suspected cause", type: "text" }],
  health: [{ key: "observation", label: "Observation", type: "text" }, { key: "treatment", label: "Treatment given", type: "text" }, { key: "antibiotics_used", label: "Antibiotics used", type: "bool" }],
  inspection: [{ key: "health", label: "Overall health", type: "text" }, { key: "antibiotics_used", label: "Antibiotics used", type: "bool" }],
  final_inspection: [{ key: "abw_g", label: "Avg body weight (g)", type: "number", step: "0.1" }, { key: "health", label: "Health", type: "text" }, { key: "antibiotics_used", label: "Antibiotics used", type: "bool" }],
  harvest_readiness: [{ key: "estimated_harvest_kg", label: "Estimated harvest (kg)", type: "number" }, { key: "planned_date", label: "Planned harvest date", type: "text" }],
  note: [],
};

export function CultureEventForm({ cultureId, action, verifierOnly, today }: {
  cultureId: string; action: (s: ActionState, fd: FormData) => Promise<ActionState>; verifierOnly?: boolean; today: string;
}) {
  const types = verifierOnly ? CULTURE_EVENT_TYPES.filter((t) => t.inspection) : CULTURE_EVENT_TYPES;
  const [type, setType] = useState(types[0].value);
  return (
    <ActionForm action={action} resetOnSuccess>
      <input type="hidden" name="culture_id" value={cultureId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Record type">
          <Select name="event_type" value={type} onChange={(e) => setType(e.target.value)}>
            {(["initial", "mid", "final", "other"] as const).map((stage) => (
              <optgroup key={stage} label={{ initial: "Stage 1 – Initial", mid: "Stage 2 – Mid-cultivation", final: "Stage 3 – Final", other: "Other" }[stage]}>
                {types.filter((t) => t.stage === stage).map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="Date"><Input type="date" name="event_date" defaultValue={today} max={today} required /></Field>
        {(FIELDS[type] ?? []).map((f) => (
          <Field key={`${type}-${f.key}`} label={f.label}>
            {f.type === "bool" ? (
              <Select name={`data.${f.key}`} defaultValue=""><option value="">—</option><option value="false">No</option><option value="true">Yes</option></Select>
            ) : (
              <Input name={`data.${f.key}`} type={f.type === "number" ? "number" : "text"} step={f.step ?? "any"} />
            )}
          </Field>
        ))}
      </div>
      <Field label="Remarks"><Textarea name="remarks" rows={2} /></Field>
      <Field label="Photographs"><Input type="file" name="photos" multiple accept="image/*" capture="environment" /></Field>
      <SubmitButton size="sm" className="justify-self-start">Save record</SubmitButton>
    </ActionForm>
  );
}
