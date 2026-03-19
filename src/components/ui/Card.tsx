import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: boolean;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padding = true,
  onClick,
}) => {
  return (
    <div
      className={`bg-white rounded-xl shadow-sm border border-gray-100 ${
        padding ? 'p-5' : ''
      } ${onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
};

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  trend?: number;
  icon?: React.ReactNode;
  color?: 'default' | 'green' | 'red' | 'blue' | 'yellow';
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  trend,
  icon,
  color = 'default',
  className = '',
}) => {
  const trendColor =
    trend === undefined ? '' : trend >= 0 ? 'text-emerald-600' : 'text-red-500';

  const bgColors = {
    default: 'bg-white',
    green: 'bg-emerald-50',
    red: 'bg-red-50',
    blue: 'bg-indigo-50',
    yellow: 'bg-amber-50',
  };

  return (
    <div
      className={`${bgColors[color]} rounded-xl border border-gray-100 shadow-sm p-5 ${className}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
            {title}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-gray-900 truncate">{value}</p>
          {trend !== undefined && (
            <p className={`mt-1 text-sm font-medium ${trendColor}`}>
              {trend >= 0 ? '+' : ''}{trend.toFixed(2)} %
            </p>
          )}
          {subtitle && (
            <p className="mt-1 text-xs text-gray-400 truncate">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="ml-3 flex-shrink-0 p-2 bg-indigo-50 rounded-lg text-indigo-600">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};
