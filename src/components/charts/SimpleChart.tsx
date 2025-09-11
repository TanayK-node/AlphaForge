import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Area, AreaChart } from 'recharts';

interface ChartData {
  time: string;
  value: number;
  volume?: number;
}

interface SimpleChartProps {
  data: ChartData[];
  type?: 'line' | 'area';
  color?: string;
  height?: number;
  showGrid?: boolean;
  showAxis?: boolean;
}

export function SimpleChart({ 
  data, 
  type = 'line',
  color = 'hsl(var(--chart-primary))',
  height = 300,
  showGrid = true,
  showAxis = true
}: SimpleChartProps) {
  const Chart = type === 'area' ? AreaChart : LineChart;
  
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <Chart data={data}>
          {showGrid && (
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke="hsl(var(--chart-grid))"
              opacity={0.3}
            />
          )}
          
          {showAxis && (
            <>
              <XAxis 
                dataKey="time" 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `₹${value}`}
              />
            </>
          )}
          
          {type === 'area' ? (
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              fill={color}
              fillOpacity={0.1}
              strokeWidth={2}
            />
          ) : (
            <Line
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={false}
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}