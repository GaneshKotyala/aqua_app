"use client";

import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

// Validated reference categorical slots (fixed order, never cycled)
const SERIES = ["#257de0", "#f47230"];
const AXIS = { fontSize: 11, fill: "#666666" };
const GRID = "#ececec";
const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

type Row = Record<string, string | number>;

function TooltipBox({ active, payload, label, unit }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-foreground">
          <span className="inline-block size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-medium tabular-nums">{nf.format(p.value)}{unit ? ` ${unit}` : ""}</span>
        </p>
      ))}
    </div>
  );
}

/** Vertical bars; one or two series sharing one axis and one unit. */
export function ColumnChart({ data, x, series, unit, height = 240 }: {
  data: Row[]; x: string; series: { key: string; label: string }[]; unit?: string; height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={{ stroke: "#d4d4d4" }} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => compact.format(v)} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={<TooltipBox unit={unit} />} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "#191919" }} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={SERIES[i]} radius={[4, 4, 0, 0]} maxBarSize={22} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal ranked bars for a single measure (species, districts, organizations). */
export function RankChart({ data, label, value, unit, height }: {
  data: Row[]; label: string; value: string; unit?: string; height?: number;
}) {
  const h = height ?? Math.max(120, data.length * 34 + 24);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid horizontal={false} stroke={GRID} />
        <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => compact.format(v)} />
        <YAxis type="category" dataKey={label} tick={AXIS} tickLine={false} axisLine={false} width={120} />
        <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} content={<TooltipBox unit={unit} />} />
        <Bar dataKey={value} name={unit === "kg" ? "Quantity" : "Count"} fill={SERIES[0]} radius={[0, 4, 4, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Trend line for a single measure. */
export function TrendChart({ data, x, y, name, unit, height = 220 }: {
  data: Row[]; x: string; y: string; name: string; unit?: string; height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={{ stroke: "#d4d4d4" }} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => compact.format(v)} />
        <Tooltip content={<TooltipBox unit={unit} />} cursor={{ stroke: "#bbbbbb", strokeDasharray: "3 3" }} />
        <Line type="monotone" dataKey={y} name={name} stroke={SERIES[0]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
