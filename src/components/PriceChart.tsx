import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  createChart,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts'
import { useEffect, useRef } from 'react'

import type { Candle } from '../lib/types.ts'

export function PriceChart(props: { coin: string; candles: Candle[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#081715' },
        textColor: '#9cc7bf',
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: 'rgba(76, 108, 103, 0.18)' },
        horzLines: { color: 'rgba(76, 108, 103, 0.18)' },
      },
      rightPriceScale: {
        borderColor: 'rgba(76, 108, 103, 0.34)',
      },
      timeScale: {
        borderColor: 'rgba(76, 108, 103, 0.34)',
        timeVisible: true,
      },
      crosshair: {
        vertLine: {
          color: '#56dcc9',
        },
        horzLine: {
          color: '#56dcc9',
        },
      },
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#38d3c2',
      downColor: '#f16d78',
      wickUpColor: '#38d3c2',
      wickDownColor: '#f16d78',
      borderVisible: false,
    })

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceScaleId: '',
      priceFormat: {
        type: 'volume',
      },
      color: '#38d3c2',
      base: 0,
    })

    chart.priceScale('').applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0,
      },
    })

    chartRef.current = chart
    candleSeriesRef.current = candleSeries
    volumeSeriesRef.current = volumeSeries

    return () => {
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current) {
      return
    }

    candleSeriesRef.current.setData(props.candles.map(toChartCandle))
    volumeSeriesRef.current.setData(props.candles.map(toVolumeBar))
    chartRef.current?.timeScale().fitContent()
  }, [props.candles])

  return (
    <div className="chart-shell">
      <div className="chart-title-row">
        <strong>{props.coin}/USDC</strong>
        <span>{props.candles.length} candles loaded</span>
      </div>
      <div className="chart-container" ref={containerRef}></div>
    </div>
  )
}

function toChartCandle(candle: Candle): CandlestickData<Time> {
  return {
    time: (candle.t / 1000) as Time,
    open: candle.o,
    high: candle.h,
    low: candle.l,
    close: candle.c,
  }
}

function toVolumeBar(candle: Candle): HistogramData<Time> {
  return {
    time: (candle.t / 1000) as Time,
    value: candle.v,
    color: candle.c >= candle.o ? 'rgba(56, 211, 194, 0.65)' : 'rgba(241, 109, 120, 0.65)',
  }
}
