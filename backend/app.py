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
class MovingAverageCrossover(Strategy):
    short_window = 20
    long_window = 50
    
    def init(self):
        self.short_ma = self.I(SMA, self.data.Close, self.short_window)
        self.long_ma = self.I(SMA, self.data.Close, self.long_window)
    
    def next(self):
        # Buy when short MA crosses above long MA
        if crossover(self.short_ma, self.long_ma):
            # Close any existing short position and go long
            if self.position.is_short:
                self.position.close()
            if not self.position.is_long:
                self.buy()
                
        # Sell when short MA crosses below long MA  
        elif crossover(self.long_ma, self.short_ma):
            # Close any existing long position and go short (or just close)
            if self.position.is_long:
                self.position.close()
            # Optionally go short (uncomment next two lines for short selling)
            # if not self.position.is_short:
            #     self.sell()


# -------- Monte Carlo Strategy --------
class MonteCarloStrategy(Strategy):
    lookback_window = 30    # Days to calculate volatility
    simulation_days = 5     # Days to simulate ahead
    num_simulations = 1000  # Number of Monte Carlo runs
    confidence_threshold = 0.65  # Confidence level for trading decisions
    stop_loss_pct = 0.05    # 5% stop loss
    take_profit_pct = 0.10  # 10% take profit
    
    def init(self):
        # Calculate rolling volatility and returns
        self.returns = self.I(self.calculate_returns, self.data.Close, self.lookback_window)
        self.volatility = self.I(self.calculate_volatility, self.data.Close, self.lookback_window)
        self.entry_price = None
        
    def calculate_returns(self, prices, window):
        """Calculate rolling returns"""
        returns = pd.Series(prices).pct_change().rolling(window=window).mean()
        return returns.fillna(0)
    
    def calculate_volatility(self, prices, window):
        """Calculate rolling volatility"""
        returns = pd.Series(prices).pct_change()
        volatility = returns.rolling(window=window).std() * np.sqrt(252)  # Annualized
        return volatility.fillna(0.2)  # Default volatility if not enough data
    
    def monte_carlo_simulation(self, current_price, mu, sigma, days, sims):
        """
        Run Monte Carlo simulation using Geometric Brownian Motion
        S(t) = S(0) * exp((mu - 0.5*sigma^2)*t + sigma*sqrt(t)*Z)
        """
        dt = 1/252  # Daily time step
        simulated_prices = []
        
        for _ in range(sims):
            prices = [current_price]
            for day in range(days):
                z = np.random.standard_normal()
                next_price = prices[-1] * np.exp((mu - 0.5 * sigma**2) * dt + sigma * np.sqrt(dt) * z)
                prices.append(next_price)
            simulated_prices.append(prices[-1])  # Final price
            
        return np.array(simulated_prices)
    
    def calculate_trading_signal(self, current_price, expected_returns):
        """Calculate trading signal based on Monte Carlo results"""
        positive_returns = np.sum(expected_returns > 0) / len(expected_returns)
        mean_return = np.mean(expected_returns)
        
        # Strong buy signal
        if positive_returns > self.confidence_threshold and mean_return > 0.02:
            return "BUY"
        # Strong sell signal  
        elif positive_returns < (1 - self.confidence_threshold) and mean_return < -0.02:
            return "SELL"
        else:
            return "HOLD"
    
    def next(self):
        current_price = self.data.Close[-1]
        
        # Skip if not enough data
        if len(self.data.Close) < self.lookback_window:
            return
            
        # Get current market parameters
        mu = self.returns[-1]  # Expected return
        sigma = self.volatility[-1]  # Volatility
        
        # Run Monte Carlo simulation
        simulated_final_prices = self.monte_carlo_simulation(
            current_price, mu, sigma, self.simulation_days, self.num_simulations
        )
        
        # Calculate expected returns
        expected_returns = (simulated_final_prices - current_price) / current_price
        
        # Get trading signal
        signal = self.calculate_trading_signal(current_price, expected_returns)
        
        # Risk management - Stop loss and take profit
        if self.position.is_long and self.entry_price:
            # Check stop loss
            if current_price <= self.entry_price * (1 - self.stop_loss_pct):
                self.position.close()
                self.entry_price = None
                return
            # Check take profit
            elif current_price >= self.entry_price * (1 + self.take_profit_pct):
                self.position.close() 
                self.entry_price = None
                return
                
        # Execute trading signals
        if signal == "BUY" and not self.position.is_long:
            # Close any short position first
            if self.position.is_short:
                self.position.close()
            # Open long position
            self.buy()
            self.entry_price = current_price
            
        elif signal == "SELL" and self.position.is_long:
            # Close long position
            self.position.close()
            self.entry_price = None
class SmaCross(Strategy):
    def init(self):
        self.sma1 = self.I(SMA, self.data.Close, 20)  # short SMA
        self.sma2 = self.I(SMA, self.data.Close, 50)  # long SMA

    def next(self):
        if crossover(self.sma1, self.sma2):
            self.buy()
        elif crossover(self.sma2, self.sma1):
            self.sell()


# -------- Backtest API --------
@app.route('/api/backtest', methods=['POST'])
def run_backtest():
    try:
        data = request.json
        symbol = data.get('symbol', 'AAPL')
        start_date = data.get('startDate', '2020-01-01')
        end_date = data.get('endDate', '2025-01-01')
        initial_cash = data.get('initialCash', 10000)
        commission = data.get('commission', 0.002)
        strategy_type = data.get('strategyType', 'sma_cross')
        print(f"Fetching data for {symbol} from {start_date} to {end_date}")  # Add thi
        # Strategy parameters
        short_window = data.get('shortWindow', 20)
        long_window = data.get('longWindow', 50)
        
        # Monte Carlo parameters
        lookback_window = data.get('lookbackWindow', 30)
        simulation_days = data.get('simulationDays', 5)  
        num_simulations = data.get('numSimulations', 1000)
        confidence_threshold = data.get('confidenceThreshold', 0.65)
        stop_loss_pct = data.get('stopLossPct', 0.05)
        take_profit_pct = data.get('takeProfitPct', 0.10)
        
        # Download data
        stock_data = yf.download(symbol, start=start_date, end=end_date)
        print(f"Downloaded data shape: {stock_data.shape}")  # Add this
        print(f"Data empty: {stock_data.empty}")  # Add this
        if stock_data.empty:
            return jsonify({"success": False, "error": f"No data found for {symbol}"}), 400
        # Flatten MultiIndex if present
        if isinstance(stock_data.columns, pd.MultiIndex):
            stock_data.columns = [col[0] for col in stock_data.columns]
        
        # Keep only required columns
        stock_data = stock_data[['Open', 'High', 'Low', 'Close', 'Volume']]
        
        # Select strategy
        if strategy_type == 'buy_and_hold':
            strategy_class = BuyAndHold
        elif strategy_type == 'moving_average_crossover':
            # Create dynamic strategy class with custom parameters
            def create_ma_strategy(short_win, long_win):
                class DynamicMA(MovingAverageCrossover):
                    short_window = short_win
                    long_window = long_win
                return DynamicMA
            strategy_class = create_ma_strategy(short_window, long_window)
        elif strategy_type == 'monte_carlo':
            # Create dynamic Monte Carlo strategy with custom parameters
            def create_mc_strategy(lookback, sim_days, num_sims, confidence, stop_loss, take_profit):
                class DynamicMC(MonteCarloStrategy):
                    lookback_window = lookback
                    simulation_days = sim_days
                    num_simulations = num_sims
                    confidence_threshold = confidence
                    stop_loss_pct = stop_loss
                    take_profit_pct = take_profit
                return DynamicMC
            strategy_class = create_mc_strategy(
                lookback_window, simulation_days, num_simulations,
                confidence_threshold, stop_loss_pct, take_profit_pct
            )
        else:
            strategy_class = SmaCross
        
        # Run backtest
        bt = Backtest(stock_data, strategy_class, cash=initial_cash, commission=commission)
        stats = bt.run()
        
        # Equity curve
        equity_curve = stats['_equity_curve']
        equity_data = [
            {
                'date': index.strftime('%Y-%m-%d'),
                'equity': float(row['Equity']),
                'drawdown': float(row['DrawdownPct'])
            }
            for index, row in equity_curve.iterrows()
        ]
        
        # Trades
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
        
        # Prepare response
        strategy_info = {
            'type': strategy_type,
            'symbol': symbol,
        }
        
        # Add strategy-specific parameters
        if strategy_type == 'moving_average_crossover':
            strategy_info.update({
                'shortWindow': short_window,
                'longWindow': long_window
            })
        elif strategy_type == 'monte_carlo':
            strategy_info.update({
                'lookbackWindow': lookback_window,
                'simulationDays': simulation_days,
                'numSimulations': num_simulations,
                'confidenceThreshold': confidence_threshold,
                'stopLossPct': stop_loss_pct,
                'takeProfitPct': take_profit_pct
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
