export interface OptionLeg {
  id: string;
  type: 'CE' | 'PE';
  action: 'BUY' | 'SELL';
  strike: number;
  expiry: string;
  quantity: number;
  premium?: number;
  lotSize: number;
}

export interface EntryCondition {
  id: string;
  type: 'time' | 'price' | 'volatility' | 'technical';
  parameter: string;
  operator: '>' | '<' | '=' | '>=' | '<=';
  value: number | string;
  enabled: boolean;
}

export interface ExitCondition {
  id: string;
  type: 'profit_target' | 'stop_loss' | 'time_based' | 'trailing_sl' | 'technical';
  parameter: string;
  value: number;
  enabled: boolean;
}

export interface TradingStrategy {
  id: string;
  name: string;
  description: string;
  type: 'directional' | 'neutral' | 'volatility';
  legs: OptionLeg[];
  entryConditions: EntryCondition[];
  exitConditions: ExitCondition[];
  maxLoss: number;
  maxProfit: number;
  breakevens: number[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StrategyTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  legs: Omit<OptionLeg, 'id' | 'strike' | 'expiry'>[];
  defaultConditions: {
    entry: Omit<EntryCondition, 'id'>[];
    exit: Omit<ExitCondition, 'id'>[];
  };
}