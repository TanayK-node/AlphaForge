import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { EquityPoint } from '@/pages/Backtest';

interface EquityCurveChartProps {
  data: EquityPoint[];
}

export function EquityCurveChart({ data }: EquityCurveChartProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value.toFixed(2)}%`;
  };

  return (
    <div className="h-96">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
          <XAxis 
            dataKey="date" 
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => new Date(value).toLocaleDateString()}
          />
          <YAxis 
            yAxisId="equity"
            orientation="left"
            tick={{ fontSize: 12 }}
            tickFormatter={formatCurrency}
          />
          <YAxis 
            yAxisId="drawdown"
            orientation="right"
            tick={{ fontSize: 12 }}
            tickFormatter={formatPercent}
          />
          <Tooltip 
            labelFormatter={(value) => new Date(value).toLocaleDateString()}
            formatter={(value: number, name: string) => {
              if (name === 'Equity') {
                return [formatCurrency(value), name];
              } else {
                return [formatPercent(value), name];
              }
            }}
          />
          <Legend />
          <Line 
            yAxisId="equity"
            type="monotone" 
            dataKey="equity" 
            stroke="hsl(var(--primary))" 
            strokeWidth={2}
            dot={false}
            name="Equity"
          />
          <Line 
            yAxisId="drawdown"
            type="monotone" 
            dataKey="drawdown" 
            stroke="hsl(var(--destructive))" 
            strokeWidth={1}
            dot={false}
            name="Drawdown %"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}