import { useEffect, useEffectEvent, useState } from 'react'

import type { Candle } from '../lib/types.ts'

const WS_URL = 'wss://api.hyperliquid.xyz/ws'

export function useHyperliquidStream(coin: string, interval: string) {
  const [status, setStatus] = useState<'connecting' | 'open' | 'closed'>('connecting')
  const [liveCandle, setLiveCandle] = useState<Candle | null>(null)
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

    if (payload.channel === 'activeAssetCtx') {
      const assetCtx = payload.data as {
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
    activeContext,
  }
}
