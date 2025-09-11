import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { 
  Plus, 
  Save, 
  Play, 
  BarChart3, 
  Settings,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

import { OptionLeg, EntryCondition, ExitCondition, TradingStrategy, StrategyTemplate, BacktestResult } from '@/types/strategy';
import { StrategyTemplates } from '@/components/strategy-builder/StrategyTemplates';
import { StrategyLegCard } from '@/components/strategy-builder/StrategyLegCard';
import { ConditionsBuilder } from '@/components/strategy-builder/ConditionsBuilder';
import { PnLVisualization } from '@/components/strategy-builder/PnLVisualization';
import { AlgorithmicStrategies } from '@/components/strategy-builder/AlgorithmicStrategies';
import { BacktestResults } from '@/components/backtest/BacktestResults';

export default function StrategyBuilder() {
  const [strategy, setStrategy] = useState<Partial<TradingStrategy>>({
    name: '',
    description: '',
    type: 'neutral',
    legs: [],
    entryConditions: [],
    exitConditions: [],
    isActive: false
  });
  
  const [activeStep, setActiveStep] = useState<'template' | 'algorithmic' | 'legs' | 'conditions' | 'visualization'>('template');
  const [draggedLeg, setDraggedLeg] = useState<OptionLeg | null>(null);
  const [editingLeg, setEditingLeg] = useState<OptionLeg | null>(null);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [isBacktesting, setIsBacktesting] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Template selection handler
  const handleSelectTemplate = (template: StrategyTemplate) => {
    const newLegs: OptionLeg[] = template.legs.map((legTemplate, index) => ({
      id: `leg-${Date.now()}-${index}`,
      ...legTemplate,
      strike: 24100 + (index * 50), // Default strikes
      expiry: '21 Nov 24',
      premium: 150 + Math.random() * 100
    }));

    const newEntryConditions: EntryCondition[] = template.defaultConditions.entry.map((condition, index) => ({
      id: `entry-${Date.now()}-${index}`,
      ...condition
    }));

    const newExitConditions: ExitCondition[] = template.defaultConditions.exit.map((condition, index) => ({
      id: `exit-${Date.now()}-${index}`,
      ...condition
    }));

    setStrategy({
      ...strategy,
      name: template.name,
      description: template.description,
      legs: newLegs,
      entryConditions: newEntryConditions,
      exitConditions: newExitConditions
    });

    setActiveStep('legs');
    toast.success(`${template.name} template loaded successfully!`);
  };

  // Add new leg
  const addNewLeg = () => {
    const newLeg: OptionLeg = {
      id: `leg-${Date.now()}`,
      type: 'CE',
      action: 'BUY',
      strike: 24100,
      expiry: '21 Nov 24',
      quantity: 1,
      lotSize: 25,
      premium: 150
    };
    
    setStrategy({
      ...strategy,
      legs: [...(strategy.legs || []), newLeg]
    });
  };

  // Remove leg
  const removeLeg = (legId: string) => {
    setStrategy({
      ...strategy,
      legs: strategy.legs?.filter(leg => leg.id !== legId) || []
    });
  };

  // Edit leg
  const editLeg = (leg: OptionLeg) => {
    setEditingLeg(leg);
  };

  // Update leg
  const updateLeg = (updatedLeg: OptionLeg) => {
    setStrategy({
      ...strategy,
      legs: strategy.legs?.map(leg => leg.id === updatedLeg.id ? updatedLeg : leg) || []
    });
    setEditingLeg(null);
  };

  // Drag handlers
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const leg = strategy.legs?.find(l => l.id === active.id);
    setDraggedLeg(leg || null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const legs = strategy.legs || [];
      const oldIndex = legs.findIndex(leg => leg.id === active.id);
      const newIndex = legs.findIndex(leg => leg.id === over.id);
      
      setStrategy({
        ...strategy,
        legs: arrayMove(legs, oldIndex, newIndex)
      });
    }
    
    setDraggedLeg(null);
  };

  // Save strategy
  const saveStrategy = () => {
    if (!strategy.name) {
      toast.error('Please provide a strategy name');
      return;
    }
    
    if (!strategy.legs || strategy.legs.length === 0) {
      toast.error('Please add at least one option leg');
      return;
    }

    toast.success('Strategy saved successfully!');
    console.log('Saving strategy:', strategy);
  };

  // Deploy strategy
  const deployStrategy = () => {
    if (!strategy.name || !strategy.legs || strategy.legs.length === 0) {
      toast.error('Please complete the strategy before deploying');
      return;
    }

    toast.success('Strategy deployed for live trading!');
    setStrategy({ ...strategy, isActive: true });
  };

  // Run algorithmic backtest
  const handleRunBacktest = async (config: any) => {
    setIsBacktesting(true);
    try {
      const response = await fetch('/api/backtest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      });
      
      const result = await response.json();
      setBacktestResult(result);
      
      if (result.success) {
        toast.success('Backtest completed successfully!');
        setActiveStep('visualization');
      } else {
        toast.error(result.error || 'Backtest failed');
      }
    } catch (error) {
      toast.error('Failed to run backtest');
      console.error('Backtest error:', error);
    } finally {
      setIsBacktesting(false);
    }
  };

  const steps = [
    { key: 'template', label: 'Options Templates', icon: Settings },
    { key: 'algorithmic', label: 'Algorithmic', icon: BarChart3 },
    { key: 'legs', label: 'Strategy Legs', icon: Plus },
    { key: 'conditions', label: 'Conditions', icon: AlertCircle },
    { key: 'visualization', label: 'Results', icon: BarChart3 }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Strategy Builder</h1>
          <p className="text-muted-foreground">Design and test your options trading strategies</p>
        </div>
        
        <div className="flex items-center space-x-3">
          <Button variant="outline" onClick={saveStrategy}>
            <Save className="h-4 w-4 mr-2" />
            Save Strategy
          </Button>
          <Button onClick={deployStrategy} className="bg-gradient-primary">
            <Play className="h-4 w-4 mr-2" />
            Deploy Live
          </Button>
        </div>
      </div>

      {/* Strategy Info */}
      <Card>
        <CardHeader>
          <CardTitle>Strategy Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Strategy Name</Label>
              <Input
                placeholder="Enter strategy name"
                value={strategy.name || ''}
                onChange={(e) => setStrategy({ ...strategy, name: e.target.value })}
              />
            </div>
            
            <div>
              <Label>Strategy Type</Label>
              <Select
                value={strategy.type}
                onValueChange={(type: any) => setStrategy({ ...strategy, type })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="directional">Directional</SelectItem>
                  <SelectItem value="neutral">Neutral</SelectItem>
                  <SelectItem value="volatility">Volatility</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Status</Label>
              <div className="flex items-center space-x-2 mt-2">
                <Badge variant={strategy.isActive ? 'default' : 'secondary'}>
                  {strategy.isActive ? 'Active' : 'Draft'}
                </Badge>
                {strategy.isActive && (
                  <CheckCircle className="h-4 w-4 text-profit" />
                )}
              </div>
            </div>
          </div>
          
          <div className="mt-4">
            <Label>Description</Label>
            <Input
              placeholder="Describe your strategy"
              value={strategy.description || ''}
              onChange={(e) => setStrategy({ ...strategy, description: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Step Navigation */}
      <div className="flex space-x-2 overflow-x-auto">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isActive = activeStep === step.key;
          const isCompleted = 
            (step.key === 'template') ||
            (step.key === 'legs' && strategy.legs && strategy.legs.length > 0) ||
            (step.key === 'conditions' && strategy.entryConditions && strategy.entryConditions.length > 0);
          
          return (
            <Button
              key={step.key}
              variant={isActive ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveStep(step.key as any)}
              className="flex items-center space-x-2 whitespace-nowrap"
            >
              <Icon className="h-4 w-4" />
              <span>{step.label}</span>
              {isCompleted && <CheckCircle className="h-3 w-3 text-profit" />}
            </Button>
          );
        })}
      </div>

      {/* Step Content */}
      {activeStep === 'template' && (
        <StrategyTemplates onSelectTemplate={handleSelectTemplate} />
      )}

      {activeStep === 'algorithmic' && (
        <AlgorithmicStrategies 
          onRunBacktest={handleRunBacktest}
          isLoading={isBacktesting}
        />
      )}

      {activeStep === 'legs' && (
        <div className="space-y-6">
          {/* Strategy Legs */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Strategy Legs ({strategy.legs?.length || 0})</CardTitle>
              <Button onClick={addNewLeg}>
                <Plus className="h-4 w-4 mr-2" />
                Add Leg
              </Button>
            </CardHeader>
            <CardContent>
              {!strategy.legs || strategy.legs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No strategy legs added yet. Click "Add Leg" to start building your strategy.
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={strategy.legs.map(leg => leg.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-4">
                      {strategy.legs.map((leg) => (
                        <StrategyLegCard
                          key={leg.id}
                          leg={leg}
                          onRemove={removeLeg}
                          onEdit={editLeg}
                        />
                      ))}
                    </div>
                  </SortableContext>
                  
                  <DragOverlay>
                    {draggedLeg ? (
                      <StrategyLegCard
                        leg={draggedLeg}
                        onRemove={() => {}}
                        onEdit={() => {}}
                        isDragging
                      />
                    ) : null}
                  </DragOverlay>
                </DndContext>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeStep === 'conditions' && (
        <ConditionsBuilder
          entryConditions={strategy.entryConditions || []}
          exitConditions={strategy.exitConditions || []}
          onUpdateEntryConditions={(conditions) => 
            setStrategy({ ...strategy, entryConditions: conditions })
          }
          onUpdateExitConditions={(conditions) => 
            setStrategy({ ...strategy, exitConditions: conditions })
          }
        />
      )}

      {activeStep === 'visualization' && (
        <>
          {backtestResult ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Backtest Results</h2>
                  <p className="text-muted-foreground">
                    {backtestResult.strategy?.type === 'buy_and_hold' ? 'Buy and Hold' : 'Moving Average Crossover'} 
                    strategy on {backtestResult.strategy?.symbol}
                  </p>
                </div>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setBacktestResult(null);
                    setActiveStep('algorithmic');
                  }}
                >
                  New Backtest
                </Button>
              </div>
              <BacktestResults result={backtestResult} />
            </div>
          ) : (
            <PnLVisualization legs={strategy.legs || []} />
          )}
        </>
      )}
    </div>
  );
}