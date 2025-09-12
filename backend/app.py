from flask import Flask, request, jsonify
from flask_cors import CORS
import yfinance as yf
from backtesting import Backtest, Strategy
from backtesting.lib import crossover
from backtesting.test import SMA
import pandas as pd
import math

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


# -------- Legacy SMA Cross Strategy --------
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
        result = {
            'success': True,
            'strategy': {
                'type': strategy_type,
                'symbol': symbol,
                'shortWindow': short_window,
                'longWindow': long_window
            },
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
