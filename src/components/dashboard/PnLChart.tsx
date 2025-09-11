import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SimpleChart } from '../charts/SimpleChart';

// Sample P&L data
const pnlData = [
  { time: '09:15', value: 0 },
  { time: '09:30', value: 1200 },
  { time: '09:45', value: 800 },
  { time: '10:00', value: 1500 },
  { time: '10:15', value: 2100 },
  { time: '10:30', value: 1800 },
  { time: '10:45', value: 2400 },
  { time: '11:00', value: 2800 },
  { time: '11:15', value: 2200 },
  { time: '11:30', value: 3200 },
  { time: '11:45', value: 3800 },
  { time: '12:00', value: 3400 },
  { time: '12:15', value: 4200 },
  { time: '12:30', value: 4800 },
  { time: '12:45', value: 4500 },
  { time: '13:00', value: 5200 },
];

export function PnLChart() {
  const currentPnL = pnlData[pnlData.length - 1]?.value || 0;
  const isProfit = currentPnL >= 0;
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Daily P&L</span>
          <span className={`text-lg font-bold ${isProfit ? 'text-profit' : 'text-loss'}`}>
            ₹{Math.abs(currentPnL).toFixed(2)}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <SimpleChart 
          data={pnlData}
          type="area"
          color={isProfit ? 'hsl(var(--profit))' : 'hsl(var(--loss))'}
          height={250}
        />
      </CardContent>
    </Card>
  );
}