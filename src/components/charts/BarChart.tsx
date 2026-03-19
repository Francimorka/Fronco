import React from 'react';
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { BarDataPoint } from '../../types';
import { formatCZK } from '../../utils/calculations';

interface BarChartProps {
  data: BarDataPoint[];
  title?: string;
  height?: number;
  color?: string;
  secondaryColor?: string;
  dataKey?: string;
  secondaryDataKey?: string;
  xKey?: string;
  formatValue?: (v: number) => string;
  showGrid?: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
  formatValue?: (v: number) => string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  label,
  formatValue,
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--tooltip-bg,#fff)', border: '1px solid var(--tooltip-border,#e5e7eb)', borderRadius: 8, padding: '6px 12px', fontSize: 13, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
      <p style={{ fontWeight: 600, color: 'var(--tooltip-text,#374151)', marginBottom: 2 }}>{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color }}>
          {formatValue ? formatValue(entry.value) : formatCZK(entry.value)}
        </p>
      ))}
    </div>
  );
};

export const BarChart: React.FC<BarChartProps> = ({
  data,
  title,
  height = 240,
  color = '#4338ca',
  secondaryColor = '#3b82f6',
  dataKey = 'value',
  secondaryDataKey,
  xKey = 'label',
  formatValue,
  showGrid = true,
}) => {
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-gray-400 text-sm"
        style={{ height }}
      >
        Žádná data
      </div>
    );
  }

  const fmt = formatValue ?? formatCZK;

  return (
    <div>
      {title && (
        <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <RechartsBarChart
          data={data}
          margin={{ top: 4, right: 8, left: 8, bottom: 4 }}
          barCategoryGap="30%"
        >
          {showGrid && (
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          )}
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#94a3b8' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => {
              if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(0)}k`;
              return String(v);
            }}
            tick={{ fontSize: 11, fill: '#94a3b8' }}
            axisLine={false}
            tickLine={false}
            width={45}
          />
          <Tooltip
            content={<CustomTooltip formatValue={fmt} />}
            cursor={{ fill: 'rgba(100,116,139,0.08)' }}
          />
          <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={48}>
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={(entry as { value: number; color?: string }).color ?? color}
              />
            ))}
          </Bar>
          {secondaryDataKey && (
            <Bar
              dataKey={secondaryDataKey}
              fill={secondaryColor}
              radius={[4, 4, 0, 0]}
              maxBarSize={48}
            />
          )}
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  );
};
