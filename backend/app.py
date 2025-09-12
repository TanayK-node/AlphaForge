from flask import Flask, request, jsonify
from flask_cors import CORS
import yfinance as yf
from backtesting import Backtest, Strategy
from backtesting.lib import crossover
from backtesting.test import SMA
import pandas as pd
import math
import numpy as np
from scipy import stats

app = Flask(__name__)
CORS(app)

# -------- Safe float helper --------
def safe_float(value):
    try:
        f = float(value)
        return f if math.isfinite(f) else 0.0
    except:
        return 0.0


# -------- Strategy --------
# -------- Buy and Hold Strategy --------
class BuyAndHold(Strategy):
    def init(self):
        self.bought = False
    
    def next(self):
        # Buy on first day and hold
        if not self.bought:
            self.buy()
            self.bought = True


# -------- Moving Average Crossover Strategy --------
# -------- Fixed Moving Average Crossover Strategy --------
class MovingAverageCrossover(Strategy):
    short_window = 20
    long_window = 50
    
    def init(self):
        self.short_ma = self.I(SMA, self.data.Close, self.short_window)
        self.long_ma = self.I(SMA, self.data.Close, self.long_window)
    
    def next(self):
        # Buy when short MA crosses above long MA
        if crossover(self.short_ma, self.long_ma):
            # Close any existing position first
            if self.position:
                self.position.close()
            # Then open new long position
            self.buy()
            
        # Sell when short MA crosses below long MA
        elif crossover(self.long_ma, self.short_ma):
            # Close any existing position
            if self.position:
                self.position.close()


# -------- Alternative: Long/Short Strategy --------
class MovingAverageLongShort(Strategy):
    short_window = 20
    long_window = 50
    
    def init(self):
        self.short_ma = self.I(SMA, self.data.Close, self.short_window)
        self.long_ma = self.I(SMA, self.data.Close, self.long_window)
    
    def next(self):
        # Buy when short MA crosses above long MA
        if crossover(self.short_ma, self.long_ma):
            # Close any existing position and go long
            if self.position.is_short:
                self.position.close()
            if not self.position.is_long:
                self.buy()
                
        # Sell when short MA crosses below long MA  
        elif crossover(self.long_ma, self.short_ma):
            # Close any existing position and go short
            if self.position.is_long:
                self.position.close()
            if not self.position.is_short:
                self.sell()  # This opens a short position


# -------- Simple RSI Strategy (Multiple Trades Example) --------
class RSIStrategy(Strategy):
    rsi_window = 14
    oversold = 30
    overbought = 70
    
    def init(self):
        self.rsi = self.I(self.calculate_rsi, self.data.Close, self.rsi_window)
    
    def calculate_rsi(self, prices, window):
        """Calculate RSI indicator"""
        prices = pd.Series(prices)
        delta = prices.diff()
        gain = delta.where(delta > 0, 0).rolling(window=window).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=window).mean()
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        return rsi.fillna(50)
    
    def next(self):
        # Buy when RSI indicates oversold
        if self.rsi[-1] < self.oversold:
            if not self.position:
                self.buy()
                
        # Sell when RSI indicates overbought
        elif self.rsi[-1] > self.overbought:
            if self.position:
                self.position.close()


# -------- Fixed SmaCross (Original) --------
class SmaCross(Strategy):
    def init(self):
        self.sma1 = self.I(SMA, self.data.Close, 20)  # short SMA
        self.sma2 = self.I(SMA, self.data.Close, 50)  # long SMA

    def next(self):
        # ORIGINAL ISSUE: This logic is correct and should generate multiple trades
        if crossover(self.sma1, self.sma2):
            self.buy()
        elif crossover(self.sma2, self.sma1):
            self.sell()  # This actually closes the position, not short sell


# -------- Mean Reversion Strategy (Multiple Trades) --------
class MeanReversionStrategy(Strategy):
    lookback_period = 20
    entry_threshold = 2.0  # Standard deviations
    exit_threshold = 0.5   # Standard deviations
    
    def init(self):
        self.sma = self.I(SMA, self.data.Close, self.lookback_period)
        self.price_std = self.I(self.calculate_std, self.data.Close, self.lookback_period)
        
    def calculate_std(self, prices, window):
        """Calculate rolling standard deviation"""
        return pd.Series(prices).rolling(window=window).std().fillna(0)
    
    def next(self):
        if len(self.data.Close) < self.lookback_period:
            return
            
        current_price = self.data.Close[-1]
        sma = self.sma[-1]
        std = self.price_std[-1]
        
        if std == 0:  # Avoid division by zero
            return
            
        # Calculate z-score
        z_score = (current_price - sma) / std
        
        # Mean reversion logic
        if z_score < -self.entry_threshold and not self.position:
            # Price is significantly below mean, buy
            self.buy()
            
        elif z_score > self.entry_threshold and not self.position:
            # Price is significantly above mean, sell short (or don't trade if no shorting)
            pass  # Skip short selling for now
            
        elif abs(z_score) < self.exit_threshold and self.position:
            # Price returned close to mean, close position
            self.position.close()


# -------- Momentum Strategy (Multiple Trades) --------
class MomentumStrategy(Strategy):
    lookback_period = 10
    momentum_threshold = 0.02  # 2% price change
    
    def init(self):
        self.momentum = self.I(self.calculate_momentum, self.data.Close, self.lookback_period)
        
    def calculate_momentum(self, prices, window):
        """Calculate price momentum (rate of change)"""
        prices = pd.Series(prices)
        momentum = prices.pct_change(periods=window)
        return momentum.fillna(0)
    
    def next(self):
        if len(self.data.Close) < self.lookback_period:
            return
            
        current_momentum = self.momentum[-1]
        
        # Momentum-based trading
        if current_momentum > self.momentum_threshold and not self.position:
            # Strong upward momentum, buy
            self.buy()
            
        elif current_momentum < -self.momentum_threshold and self.position:
            # Downward momentum, close long position
            self.position.close()


# -------- Testing Strategy Behavior --------
class DebugStrategy(Strategy):
    """Strategy to debug trading behavior"""
    
    def init(self):
        self.sma1 = self.I(SMA, self.data.Close, 10)
        self.sma2 = self.I(SMA, self.data.Close, 20)
        self.trade_count = 0
    
    def next(self):
        if crossover(self.sma1, self.sma2):
            self.trade_count += 1
            print(f"Trade {self.trade_count}: BUY signal on {self.data.index[-1]}, Price: {self.data.Close[-1]:.2f}")
            if self.position:
                print(f"  Closing existing position first")
                self.position.close()
            self.buy()
            
        elif crossover(self.sma2, self.sma1):
            if self.position:
                print(f"Trade {self.trade_count}: SELL signal on {self.data.index[-1]}, Price: {self.data.Close[-1]:.2f}")
                self.position.close()

# -------- Backtest API --------
@app.route('/api/backtest', methods=['POST'])
# Add these strategy selections to your existing backend:

# In your /api/backtest route, update the strategy selection:

@app.route('/api/backtest', methods=['POST'])
def run_backtest():
    try:
        data = request.json
        symbol = data.get('symbol', 'AAPL')
        start_date = data.get('startDate', '2020-01-01')
        end_date = data.get('endDate', '2024-01-01')  # Fixed default date
        initial_cash = data.get('initialCash', 10000)
        commission = data.get('commission', 0.002)
        strategy_type = data.get('strategyType', 'sma_cross')
        
        print(f"Fetching data for {symbol} from {start_date} to {end_date}")
        
        # Strategy parameters
        short_window = data.get('shortWindow', 20)
        long_window = data.get('longWindow', 50)
        
        # RSI parameters
        rsi_window = data.get('rsiWindow', 14)
        oversold = data.get('oversold', 30)
        overbought = data.get('overbought', 70)
        
        # Mean Reversion parameters
        lookback_period = data.get('lookbackPeriod', 20)
        entry_threshold = data.get('entryThreshold', 2.0)
        exit_threshold = data.get('exitThreshold', 0.5)
        
        # Momentum parameters
        momentum_lookback = data.get('momentumLookback', 10)
        momentum_threshold = data.get('momentumThreshold', 0.02)
        
        # Download data
        stock_data = yf.download(symbol, start=start_date, end=end_date)
        print(f"Downloaded data shape: {stock_data.shape}")
        
        if stock_data.empty:
            return jsonify({"success": False, "error": f"No data found for {symbol}"}), 400
            
        # Flatten MultiIndex if present
        if isinstance(stock_data.columns, pd.MultiIndex):
            stock_data.columns = [col[0] for col in stock_data.columns]
        
        # Keep only required columns
        stock_data = stock_data[['Open', 'High', 'Low', 'Close', 'Volume']]
        
        # Validate sufficient data
        min_required_data = max(short_window, long_window, rsi_window, lookback_period, momentum_lookback) + 10
        if len(stock_data) < min_required_data:
            return jsonify({
                "success": False, 
                "error": f"Insufficient data. Need at least {min_required_data} days, got {len(stock_data)}"
            }), 400
        
        # Select strategy
        if strategy_type == 'buy_and_hold':
            strategy_class = BuyAndHold
            
        elif strategy_type == 'moving_average_crossover':
            # Fixed MA Crossover - will generate multiple trades
            class DynamicMA(Strategy):
                def init(self):
                    self.short_ma = self.I(SMA, self.data.Close, short_window)
                    self.long_ma = self.I(SMA, self.data.Close, long_window)
                
                def next(self):
                    # Buy when short MA crosses above long MA
                    if crossover(self.short_ma, self.long_ma):
                        if self.position:
                            self.position.close()
                        self.buy()
                    # Sell when short MA crosses below long MA
                    elif crossover(self.long_ma, self.short_ma):
                        if self.position:
                            self.position.close()
            
            strategy_class = DynamicMA
            
        elif strategy_type == 'rsi':
            # RSI Strategy - multiple trades based on overbought/oversold
            class DynamicRSI(Strategy):
                def init(self):
                    self.rsi = self.I(self.calculate_rsi, self.data.Close, rsi_window)
                
                def calculate_rsi(self, prices, window):
                    prices = pd.Series(prices)
                    delta = prices.diff()
                    gain = delta.where(delta > 0, 0).rolling(window=window).mean()
                    loss = (-delta.where(delta < 0, 0)).rolling(window=window).mean()
                    rs = gain / loss
                    rsi = 100 - (100 / (1 + rs))
                    return rsi.fillna(50)
                
                def next(self):
                    if self.rsi[-1] < oversold and not self.position:
                        self.buy()
                    elif self.rsi[-1] > overbought and self.position:
                        self.position.close()
            
            strategy_class = DynamicRSI
            
        elif strategy_type == 'mean_reversion':
            # Mean Reversion Strategy
            class DynamicMeanReversion(Strategy):
                def init(self):
                    self.sma = self.I(SMA, self.data.Close, lookback_period)
                    self.price_std = self.I(self.calculate_std, self.data.Close, lookback_period)
                    
                def calculate_std(self, prices, window):
                    return pd.Series(prices).rolling(window=window).std().fillna(0)
                
                def next(self):
                    if len(self.data.Close) < lookback_period:
                        return
                        
                    current_price = self.data.Close[-1]
                    sma = self.sma[-1]
                    std = self.price_std[-1]
                    
                    if std == 0:
                        return
                        
                    z_score = (current_price - sma) / std
                    
                    # Buy when price is significantly below mean
                    if z_score < -entry_threshold and not self.position:
                        self.buy()
                    # Sell when price returns close to mean
                    elif abs(z_score) < exit_threshold and self.position:
                        self.position.close()
            
            strategy_class = DynamicMeanReversion
            
        elif strategy_type == 'momentum':
            # Momentum Strategy
            class DynamicMomentum(Strategy):
                def init(self):
                    self.momentum = self.I(self.calculate_momentum, self.data.Close, momentum_lookback)
                    
                def calculate_momentum(self, prices, window):
                    prices = pd.Series(prices)
                    momentum = prices.pct_change(periods=window)
                    return momentum.fillna(0)
                
                def next(self):
                    if len(self.data.Close) < momentum_lookback:
                        return
                        
                    current_momentum = self.momentum[-1]
                    
                    # Momentum-based trading
                    if current_momentum > momentum_threshold and not self.position:
                        self.buy()
                    elif current_momentum < -momentum_threshold and self.position:
                        self.position.close()
            
            strategy_class = DynamicMomentum
            
        elif strategy_type == 'moving_average_long_short':
            # Long/Short MA Strategy
            class DynamicMALongShort(Strategy):
                def init(self):
                    self.short_ma = self.I(SMA, self.data.Close, short_window)
                    self.long_ma = self.I(SMA, self.data.Close, long_window)
                
                def next(self):
                    if crossover(self.short_ma, self.long_ma):
                        if self.position.is_short:
                            self.position.close()
                        if not self.position.is_long:
                            self.buy()
                    elif crossover(self.long_ma, self.short_ma):
                        if self.position.is_long:
                            self.position.close()
                        if not self.position.is_short:
                            self.sell()
            
            strategy_class = DynamicMALongShort
            
        else:  # Default SMA Cross
            strategy_class = SmaCross
        
        # Run backtest
        print(f"Running backtest with {strategy_type} strategy")
        bt = Backtest(stock_data, strategy_class, cash=initial_cash, commission=commission)
        stats = bt.run()
        
        # Process results (same as before)
        equity_curve = stats['_equity_curve']
        equity_data = [
            {
                'date': index.strftime('%Y-%m-%d'),
                'equity': float(row['Equity']),
                'drawdown': float(row['DrawdownPct'])
            }
            for index, row in equity_curve.iterrows()
        ]
        
        trades = stats['_trades']
        trades_data = [
            {
                'entryTime': trade['EntryTime'].strftime('%Y-%m-%d'),
                'exitTime': trade['ExitTime'].strftime('%Y-%m-%d'),
                'entryPrice': float(trade['EntryPrice']),
                'exitPrice': float(trade['ExitPrice']),
                'pnl': float(trade['PnL']),
                'pnlPct': float(trade['ReturnPct']),
                'size': float(trade['Size'])
            }
            for _, trade in trades.iterrows()
        ]
        
        print(f"Backtest completed. Total trades: {len(trades_data)}")
        
        # Strategy info
        strategy_info = {
            'type': strategy_type,
            'symbol': symbol,
            'shortWindow': short_window,
            'longWindow': long_window,
        }
        
        if strategy_type == 'rsi':
            strategy_info.update({
                'rsiWindow': rsi_window,
                'oversold': oversold,
                'overbought': overbought
            })
        elif strategy_type == 'mean_reversion':
            strategy_info.update({
                'lookbackPeriod': lookback_period,
                'entryThreshold': entry_threshold,
                'exitThreshold': exit_threshold
            })
        elif strategy_type == 'momentum':
            strategy_info.update({
                'momentumLookback': momentum_lookback,
                'momentumThreshold': momentum_threshold
            })
        
        result = {
            'success': True,
            'strategy': strategy_info,
            'stats': {
                'startDate': start_date,
                'endDate': end_date,
                'duration': str(stats['Duration']),
                'exposureTime': safe_float(stats['Exposure Time [%]']),
                'equityFinal': safe_float(stats['Equity Final [$]']),
                'equityPeak': safe_float(stats['Equity Peak [$]']),
                'totalReturn': safe_float(stats['Return [%]']),
                'buyHoldReturn': safe_float(stats['Buy & Hold Return [%]']),
                'returnAnnualized': safe_float(stats['Return (Ann.) [%]']),
                'volatilityAnnualized': safe_float(stats['Volatility (Ann.) [%]']),
                'sharpeRatio': safe_float(stats['Sharpe Ratio']),
                'sortinoRatio': safe_float(stats['Sortino Ratio']),
                'calmarRatio': safe_float(stats['Calmar Ratio']),
                'maxDrawdown': safe_float(stats['Max. Drawdown [%]']),
                'avgDrawdown': safe_float(stats['Avg. Drawdown [%]']),
                'maxDrawdownDuration': str(stats['Max. Drawdown Duration']),
                'avgDrawdownDuration': str(stats['Avg. Drawdown Duration']),
                'numTrades': int(stats['# Trades']),
                'winRate': safe_float(stats['Win Rate [%]']),
                'bestTrade': safe_float(stats['Best Trade [%]']),
                'worstTrade': safe_float(stats['Worst Trade [%]']),
                'avgTrade': safe_float(stats['Avg. Trade [%]']),
                'maxTradeDuration': str(stats['Max. Trade Duration']),
                'avgTradeDuration': str(stats['Avg. Trade Duration']),
                'profitFactor': safe_float(stats['Profit Factor']),
                'sqn': safe_float(stats['SQN'])
            },
            'equityCurve': equity_data,
            'trades': trades_data
        }
        
        return jsonify(result)
        
    except Exception as e:
        print(f"Error in backtest: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


# -------- Health check --------
@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy'})


if __name__ == '__main__':
    app.run(debug=True, port=5000)
