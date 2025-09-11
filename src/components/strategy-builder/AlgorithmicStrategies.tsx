import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Play, TrendingUp, BarChart3, Activity } from 'lucide-react';

interface AlgorithmicConfig {
  strategyType: 'buy_and_hold' | 'moving_average_crossover';
  symbol: string;
  startDate: string;
  endDate: string;
  initialCash: number;
  commission: number;
  shortWindow?: number;
  longWindow?: number;
}

interface AlgorithmicStrategiesProps {
  onRunBacktest: (config: AlgorithmicConfig) => void;
  isLoading?: boolean;
}

export function AlgorithmicStrategies({ onRunBacktest, isLoading = false }: AlgorithmicStrategiesProps) {
  const [config, setConfig] = useState<AlgorithmicConfig>({
    strategyType: 'buy_and_hold',
    symbol: 'AAPL',
    startDate: '2020-01-01',
    endDate: '2024-12-31',
    initialCash: 10000,
    commission: 0.002,
    shortWindow: 20,
    longWindow: 50
  });

  const strategies = [
    {
      id: 'buy_and_hold',
      name: 'Buy and Hold',
      description: 'Buy asset once at the beginning, hold till the end. Good baseline for comparison.',
      icon: TrendingUp,
      color: 'bg-blue-500'
    },
    {
      id: 'moving_average_crossover',
      name: 'Moving Average Crossover',
      description: 'Buy when short-term MA > long-term MA. Sell when short-term MA < long-term MA.',
      icon: Activity,
      color: 'bg-green-500'
    }
  ];

  const handleRunBacktest = () => {
    if (!config.symbol) {
      toast.error('Please enter a symbol');
      return;
    }
    
    if (config.strategyType === 'moving_average_crossover') {
      if (!config.shortWindow || !config.longWindow || config.shortWindow >= config.longWindow) {
        toast.error('Short window must be less than long window');
        return;
      }
    }

    onRunBacktest(config);
  };

  return (
    <div className="space-y-6">
      {/* Strategy Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Algorithmic Strategy</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {strategies.map((strategy) => {
              const Icon = strategy.icon;
              const isSelected = config.strategyType === strategy.id;
              
              return (
                <div
                  key={strategy.id}
                  className={`border rounded-lg p-4 cursor-pointer transition-all ${
                    isSelected 
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20' 
                      : 'hover:border-primary/50'
                  }`}
                  onClick={() => setConfig({ ...config, strategyType: strategy.id as any })}
                >
                  <div className="flex items-start space-x-3">
                    <div className={`p-2 rounded-lg text-white ${strategy.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium">{strategy.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {strategy.description}
                      </p>
                      {isSelected && (
                        <Badge variant="default" className="mt-2">
                          Selected
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Strategy Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Basic Parameters */}
            <div>
              <Label>Symbol</Label>
              <Input
                placeholder="e.g., AAPL, MSFT, GOOGL"
                value={config.symbol}
                onChange={(e) => setConfig({ ...config, symbol: e.target.value.toUpperCase() })}
              />
            </div>
            
            <div>
              <Label>Start Date</Label>
              <Input
                type="date"
                value={config.startDate}
                onChange={(e) => setConfig({ ...config, startDate: e.target.value })}
              />
            </div>
            
            <div>
              <Label>End Date</Label>
              <Input
                type="date"
                value={config.endDate}
                onChange={(e) => setConfig({ ...config, endDate: e.target.value })}
              />
            </div>
            
            <div>
              <Label>Initial Cash ($)</Label>
              <Input
                type="number"
                value={config.initialCash}
                onChange={(e) => setConfig({ ...config, initialCash: Number(e.target.value) })}
              />
            </div>
            
            <div>
              <Label>Commission (%)</Label>
              <Input
                type="number"
                step="0.001"
                value={config.commission}
                onChange={(e) => setConfig({ ...config, commission: Number(e.target.value) })}
              />
            </div>
            
            {/* Moving Average Parameters */}
            {config.strategyType === 'moving_average_crossover' && (
              <>
                <div>
                  <Label>Short Window (days)</Label>
                  <Input
                    type="number"
                    value={config.shortWindow || 20}
                    onChange={(e) => setConfig({ ...config, shortWindow: Number(e.target.value) })}
                  />
                </div>
                
                <div>
                  <Label>Long Window (days)</Label>
                  <Input
                    type="number"
                    value={config.longWindow || 50}
                    onChange={(e) => setConfig({ ...config, longWindow: Number(e.target.value) })}
                  />
                </div>
              </>
            )}
          </div>
          
          <Separator className="my-6" />
          
          {/* Strategy Description */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-medium mb-2">Strategy Details</h4>
            {config.strategyType === 'buy_and_hold' && (
              <p className="text-sm text-muted-foreground">
                This strategy purchases the asset on the first trading day and holds it until the end of the period. 
                It serves as a baseline to compare other strategies against.
              </p>
            )}
            {config.strategyType === 'moving_average_crossover' && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  This strategy uses two moving averages: a short-term ({config.shortWindow} days) and 
                  a long-term ({config.longWindow} days).
                </p>
                <ul className="text-sm text-muted-foreground list-disc ml-4 space-y-1">
                  <li><strong>Buy Signal:</strong> When short MA crosses above long MA</li>
                  <li><strong>Sell Signal:</strong> When short MA crosses below long MA</li>
                </ul>
              </div>
            )}
          </div>
          
          <Button 
            onClick={handleRunBacktest} 
            className="w-full mt-6"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <BarChart3 className="h-4 w-4 mr-2 animate-pulse" />
                Running Backtest...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Run Backtest
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}