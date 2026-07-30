'use client'

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export type DashboardChartDatum = {
  name: string
  value: number
  fill: string
}

export function DashboardAnalyticsChart({ data }: { data: DashboardChartDatum[] }) {
  return (
    <div className="h-52 w-full" role="img" aria-label="Bar chart of network analytics">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barSize={28}>
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#64748b', fontSize: 12 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            width={28}
          />
          <Tooltip
            cursor={{ fill: 'rgba(79,70,229,0.06)' }}
            contentStyle={{
              borderRadius: 12,
              border: '1px solid #e2e8f0',
              boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
            }}
          />
          <Bar dataKey="value" radius={[10, 10, 6, 6]}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
