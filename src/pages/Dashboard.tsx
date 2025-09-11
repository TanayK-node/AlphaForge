import { TrendingUp, DollarSign, Activity, Target, Users, BarChart3 } from 'lucide-react';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { PositionCard } from '@/components/dashboard/PositionCard';
import { StrategyCard } from '@/components/dashboard/StrategyCard';
import { PnLChart } from '@/components/dashboard/PnLChart';
import { OptionsChain } from '@/components/dashboard/OptionsChain';
import { TradingQuickActions } from '@/components/dashboard/TradingQuickActions';

// Sample data
const metrics = [
  {
    title: "Total P&L",
    value: "₹5,240.00",
    change: "+12.5% from yesterday",
    changeType: "profit" as const,
    icon: DollarSign
  },
  {
    title: "Active Positions",
    value: "8",
    change: "3 expiring today",
    changeType: "neutral" as const,
    icon: Activity
  },
  {
    title: "Win Rate",
    value: "73.2%",
    change: "+2.4% this week",
    changeType: "profit" as const,
    icon: Target
  },
  {
    title: "Active Strategies",
    value: "4",
    change: "2 running live",
    changeType: "neutral" as const,
    icon: BarChart3
  }
];

const positions = [
  {
    id: '1',
    strategy: '920 Straddle',
    underlying: 'BANKNIFTY',
    type: 'CE' as const,
    strike: 46500,
    expiry: '21 Nov 24',
    quantity: 25,
    entry: 284.50,
    ltp: 312.20,
    pnl: 692.50,
    pnlPercent: 9.73
  },
  {
    id: '2',
    strategy: 'Iron Condor',
    underlying: 'NIFTY',
    type: 'PE' as const,
    strike: 24000,
    expiry: '21 Nov 24',
    quantity: 50,
    entry: 156.80,
    ltp: 143.20,
    pnl: -680.00,
    pnlPercent: -8.67
  },
  {
    id: '3',
    strategy: 'Butterfly',
    underlying: 'BANKNIFTY',
    type: 'CE' as const,
    strike: 47000,
    expiry: '28 Nov 24',
    quantity: 25,
    entry: 198.40,
    ltp: 225.60,
    pnl: 680.00,
    pnlPercent: 13.71
  }
];

const strategies = [
  {
    id: '1',
    name: '920 Straddle',
    type: 'Market Neutral',
    status: 'active' as const,
    pnl: 2450.00,
    pnlPercent: 12.25,
    trades: 18,
    winRate: 77.8,
    nextTrade: 'Tomorrow 09:20'
  },
  {
    id: '2',
    name: 'Iron Condor',
    type: 'Range Bound',
    status: 'paused' as const,
    pnl: -890.00,
    pnlPercent: -4.45,
    trades: 12,
    winRate: 66.7
  },
  {
    id: '3',
    name: 'Range Breakout',
    type: 'Momentum',
    status: 'active' as const,
    pnl: 1680.00,
    pnlPercent: 8.40,
    trades: 24,
    winRate: 70.8,
    nextTrade: 'Today 14:30'
  }
];

export default function Dashboard() {
  return (
    <div className="space-y-6">
      {/* Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric, index) => (
          <MetricCard key={index} {...metric} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* P&L Chart - spans 2 columns */}
        <div className="lg:col-span-2">
          <PnLChart />
        </div>
        
        {/* Quick Stats */}
        <div className="space-y-4">
          <div className="bg-gradient-card rounded-lg p-4 border">
            <h3 className="font-semibold mb-2">Market Status</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>NIFTY 50</span>
                <span className="text-profit">24,123.40 (+0.85%)</span>
              </div>
              <div className="flex justify-between">
                <span>BANK NIFTY</span>
                <span className="text-loss">51,234.60 (-0.42%)</span>
              </div>
              <div className="flex justify-between">
                <span>VIX</span>
                <span className="text-neutral">14.32 (+2.15%)</span>
              </div>
            </div>
          </div>
          
          <div className="bg-gradient-card rounded-lg p-4 border">
            <h3 className="font-semibold mb-2">Today's Trades</h3>
            <div className="text-2xl font-bold text-profit">₹3,240</div>
            <p className="text-sm text-muted-foreground">Realized P&L</p>
            <div className="mt-2 text-sm">
              <div className="flex justify-between">
                <span>Winners: 6</span>
                <span>Losers: 2</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Options Chain and Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <OptionsChain />
        <TradingQuickActions />
      </div>

      {/* Active Positions */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Active Positions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {positions.map((position) => (
            <PositionCard key={position.id} position={position} />
          ))}
        </div>
      </div>

      {/* Active Strategies */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Active Strategies</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {strategies.map((strategy) => (
            <StrategyCard key={strategy.id} strategy={strategy} />
          ))}
        </div>
      </div>
    </div>
  );
}