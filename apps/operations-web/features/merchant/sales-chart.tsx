"use client";

import { EmptyState } from "@deliup/ui";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function SalesChart({ points }: { points: Array<{ date: string; valueCents?: number; count?: number }> }) {
  if (points.length === 0) {
    return <EmptyState title="Sem dados no período" description="O gráfico aparece quando a API devolver a série." />;
  }
  const money = points.some((point) => point.valueCents !== undefined);
  return (
    <div className="h-64 rounded-[16px] bg-surface p-3">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points}>
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Area type="monotone" dataKey={money ? "valueCents" : "count"} stroke="#0F766E" fill="#0D9488" fillOpacity={0.18} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
