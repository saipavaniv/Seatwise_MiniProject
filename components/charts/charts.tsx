"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { fontSize: 11, fill: "#9a8d81", fontFamily: "var(--font-geist-mono)" };
const tip = { contentStyle: { border: "1px solid #cbbca6", borderRadius: 5, fontSize: 12, boxShadow: "none" }, labelStyle: { color: "#6b5f56" } };

export function RankTrend({ data, height = 200, label = "Rank" }: { data: { year: number; value: number }[]; height?: number; label?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke="#ece3d4" vertical={false} />
        <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: "#e4d9c8" }} />
        <YAxis reversed tick={axis} tickLine={false} axisLine={false} width={44} allowDecimals={false} domain={[(min: number) => Math.max(1, Math.floor(min * 0.9) - 1), (max: number) => Math.ceil(max * 1.1) + 1]} />
        <Tooltip {...tip} formatter={(v) => [String(v), label]} />
        <Line type="linear" dataKey="value" stroke="#7b1e2e" strokeWidth={2} dot={{ r: 3, fill: "#fffcf6", stroke: "#7b1e2e", strokeWidth: 2 }} activeDot={{ r: 5, fill: "#e3a21a", stroke: "#7b1e2e" }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ParamBars({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
        <XAxis type="number" domain={[0, 100]} tick={axis} tickLine={false} axisLine={{ stroke: "#e4d9c8" }} />
        <YAxis type="category" dataKey="name" tick={{ ...axis, fill: "#3b312b", fontFamily: "var(--font-geist-sans)" }} width={150} tickLine={false} axisLine={false} />
        <Tooltip {...tip} cursor={{ fill: "#f1e9dc" }} formatter={(v) => [Number(v).toFixed(2), "Score"]} />
        <Bar dataKey="value" fill="#1f5c58" barSize={12} radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SeriesLines({ data, series, height = 220 }: { data: Record<string, number | string | null>[]; series: { key: string; color: string; label: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid stroke="#ece3d4" vertical={false} />
        <XAxis dataKey="x" tick={axis} tickLine={false} axisLine={{ stroke: "#e4d9c8" }} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={44} />
        <Tooltip {...tip} />
        {series.map((s) => (
          <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={1.75} dot={false} type="monotone" connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, height = 220, color = "#7b1e2e" }: { data: { x: string; value: number }[]; height?: number; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
        <CartesianGrid stroke="#ece3d4" vertical={false} />
        <XAxis dataKey="x" tick={axis} tickLine={false} axisLine={{ stroke: "#e4d9c8" }} interval={0} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={40} allowDecimals={false} />
        <Tooltip {...tip} cursor={{ fill: "#f1e9dc" }} />
        <Bar dataKey="value" fill={color} barSize={18} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
