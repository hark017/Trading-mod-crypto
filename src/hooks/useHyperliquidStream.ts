import { useEffect, useEffectEvent, useState } from 'react'

import type { Candle, OrderBookSnapshot, RecentTrade } from '../lib/types.ts'

const WS_URL = 'wss://api.hyperliquid.xyz/ws'

export function useHyperliquidStream(coin: string, interval: string) {
  const [status, setStatus] = useState<'connecting' | 'open' | 'closed'>('connecting')
  const [liveCandle, setLiveCandle] = useState<Candle | null>(null)
  const [orderBook, setOrderBook] = useState<OrderBookSnapshot | null>(null)
  const [trades, setTrades] = useState<RecentTrade[]>([])
  const [activeContext, setActiveContext] = useState<{
    markPx: number
    midPx: number
    oraclePx: number
    funding: number
    openInterest: number
  } | null>(null)

  const handleMessage = useEffectEvent((event: MessageEvent) => {
    const payload = JSON.parse(String(event.data)) as {
      channel: string
      data: unknown
    }

    if (payload.channel === 'candle') {
      const candle = payload.data as {
        t: number
        T: number
        s: string
        i: string
        o: string
        h: string
        l: string
        c: string
        v: string
        n: number
      }

      setLiveCandle({
        ...candle,
        o: Number(candle.o),
        h: Number(candle.h),
        l: Number(candle.l),
        c: Number(candle.c),
        v: Number(candle.v),
      })
    }

    if (payload.channel === 'l2Book') {
      const book = payload.data as {
        coin: string
        time: number
        levels: Array<Array<{ px: string; sz: string; n: number }>>
      }
      const bids = (book.levels[0] ?? []).map((level) => ({
        px: Number(level.px),
        sz: Number(level.sz),
        orders: level.n,
      }))
      const asks = (book.levels[1] ?? []).map((level) => ({
        px: Number(level.px),
        sz: Number(level.sz),
        orders: level.n,
      }))
      const bestBid = bids[0]?.px ?? 0
      const bestAsk = asks[0]?.px ?? 0

      setOrderBook({
        coin: book.coin,
        time: book.time,
        bids,
        asks,
        spread: bestAsk - bestBid,
        spreadPct: bestAsk > 0 ? ((bestAsk - bestBid) / bestAsk) * 100 : 0,
      })
    }

    if (payload.channel === 'trades') {
      const nextTrades = (payload.data as Array<{
        coin: string
        side: 'B' | 'A'
        px: string
        sz: string
        time: number
        hash: string
        tid: number
      }>).map((trade) => ({
        ...trade,
        px: Number(trade.px),
        sz: Number(trade.sz),
      }))

      setTrades((currentTrades) => [...nextTrades, ...currentTrades].slice(0, 32))
    }

    if (payload.channel === 'activeAssetCtx') {
      const assetCtx = payload.data as {
        coin: string
        ctx: {
          markPx: number
          midPx: number
          oraclePx: number
          funding: number
          openInterest: number
        }
      }

      setActiveContext({
        markPx: Number(assetCtx.ctx.markPx),
        midPx: Number(assetCtx.ctx.midPx),
        oraclePx: Number(assetCtx.ctx.oraclePx),
        funding: Number(assetCtx.ctx.funding),
        openInterest: Number(assetCtx.ctx.openInterest),
      })
    }
  })

  useEffect(() => {
    if (!coin) {
      return
    }

    const socket = new WebSocket(WS_URL)

    socket.addEventListener('open', () => {
      setTrades([])
      setStatus('open')
      socket.send(
        JSON.stringify({
          method: 'subscribe',
          subscription: {
            type: 'candle',
            coin,
            interval,
          },
        }),
      )
      socket.send(
        JSON.stringify({
          method: 'subscribe',
          subscription: {
            type: 'l2Book',
            coin,
          },
        }),
      )
      socket.send(
        JSON.stringify({
          method: 'subscribe',
          subscription: {
            type: 'trades',
            coin,
          },
        }),
      )
      socket.send(
        JSON.stringify({
          method: 'subscribe',
          subscription: {
            type: 'activeAssetCtx',
            coin,
          },
        }),
      )
    })

    socket.addEventListener('message', handleMessage)
    socket.addEventListener('close', () => setStatus('closed'))
    socket.addEventListener('error', () => setStatus('closed'))

    return () => {
      socket.close()
    }
  }, [coin, interval])

  return {
    status,
    liveCandle,
    orderBook,
    trades,
    activeContext,
  }
}
