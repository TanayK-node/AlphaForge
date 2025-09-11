import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, MoreHorizontal } from 'lucide-react';

interface Position {
  id: string;
  strategy: string;
  underlying: string;
  type: 'CE' | 'PE';
  strike: number;
  expiry: string;
  quantity: number;
  entry: number;
  ltp: number;
  pnl: number;
  pnlPercent: number;
}

interface PositionCardProps {
  position: Position;
}

export function PositionCard({ position }: PositionCardProps) {
  const isProfitable = position.pnl >= 0;
  
  return (
    <Card className="relative">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle className="text-base font-semibold">
            {position.underlying} {position.strike} {position.type}
          </CardTitle>
          <p className="text-sm text-muted-foreground">{position.strategy}</p>
        </div>
        <div className="flex items-center space-x-2">
          <Badge variant={position.type === 'CE' ? 'default' : 'secondary'}>
            {position.type}
          </Badge>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Quantity</p>
            <p className="font-medium">{position.quantity}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Expiry</p>
            <p className="font-medium">{position.expiry}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Entry</p>
            <p className="font-medium">₹{position.entry.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">LTP</p>
            <p className="font-medium">₹{position.ltp.toFixed(2)}</p>
          </div>
        </div>
        
        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-center space-x-2">
            {isProfitable ? (
              <TrendingUp className="h-4 w-4 text-profit" />
            ) : (
              <TrendingDown className="h-4 w-4 text-loss" />
            )}
            <span className={cn(
              "font-semibold",
              isProfitable ? "text-profit" : "text-loss"
            )}>
              ₹{Math.abs(position.pnl).toFixed(2)}
            </span>
          </div>
          <Badge 
            variant="outline"
            className={cn(
              isProfitable ? "border-profit text-profit" : "border-loss text-loss"
            )}
          >
            {isProfitable ? '+' : ''}{position.pnlPercent.toFixed(2)}%
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}