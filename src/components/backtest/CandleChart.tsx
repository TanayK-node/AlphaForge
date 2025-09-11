import { useEffect, useState } from "react";
import ReactApexChart from "react-apexcharts";

export interface OHLC {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface CandleChartProps {
  symbol: string;
  startDate: string;
  endDate: string;
}

export function CandleChart({ symbol, startDate, endDate }: CandleChartProps) {
  const [candles, setCandles] = useState<OHLC[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("http://localhost:5000/api/backtest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol, startDate, endDate }),
        });
        const data = await res.json();
        if (data.success) {
          setCandles(data.ohlcData);
        } else {
          console.error("Backtest failed:", data.error);
        }
      } catch (err) {
        console.error("Error fetching backtest data:", err);
      }
    }

    fetchData();
  }, [symbol, startDate, endDate]);

  const series = [
    {
      data: candles.map(c => ({
        x: new Date(c.time),
        y: [c.open, c.high, c.low, c.close],
      })),
    },
  ];

  const options: ApexCharts.ApexOptions = {
    chart: { type: "candlestick", height: 400, toolbar: { show: true } },
    xaxis: { type: "datetime" },
    yaxis: { tooltip: { enabled: true } },
  };

  return <ReactApexChart options={options} series={series} type="candlestick" height={400} />;
}
