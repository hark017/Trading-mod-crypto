import cors from 'cors'
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

import { getCandles, getMarkets, getOrderBook, getRecentTrades } from './services/hyperliquid.ts'
import { executePaperTrade, getWalletSummary, resetWallet } from './services/paperTrading.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const port = Number(process.env.PORT ?? 8787)

app.use(cors())
app.use(express.json())

const tradeSchema = z.object({
  coin: z.string().min(1),
  side: z.enum(['buy', 'sell']),
  amount: z.coerce.number().positive(),
  amountMode: z.enum(['base', 'quote']),
  leverage: z.coerce.number().positive(),
  marginMode: z.enum(['cross', 'isolated']),
})

app.get('/api/markets', async (_request, response) => {
  try {
    const markets = await getMarkets()
    response.json({ markets })
  } catch (error) {
    response.status(500).json({ error: getErrorMessage(error) })
  }
})

app.get('/api/markets/:coin/candles', async (request, response) => {
  const interval = String(request.query.interval ?? '1h')
  const lookback = Number(request.query.lookback ?? 168)

  try {
    const candles = await getCandles(request.params.coin, interval, lookback)
    response.json({ candles })
  } catch (error) {
    response.status(500).json({ error: getErrorMessage(error) })
  }
})

app.get('/api/markets/:coin/order-book', async (request, response) => {
  try {
    const orderBook = await getOrderBook(request.params.coin)
    response.json({ orderBook })
  } catch (error) {
    response.status(500).json({ error: getErrorMessage(error) })
  }
})

app.get('/api/markets/:coin/recent-trades', async (request, response) => {
  try {
    const trades = await getRecentTrades(request.params.coin)
    response.json({ trades })
  } catch (error) {
    response.status(500).json({ error: getErrorMessage(error) })
  }
})

app.get('/api/wallets/:address', async (request, response) => {
  try {
    const wallet = await getWalletSummary(request.params.address)
    response.json({ wallet })
  } catch (error) {
    response.status(500).json({ error: getErrorMessage(error) })
  }
})

app.post('/api/wallets/:address/trades', async (request, response) => {
  const parsed = tradeSchema.safeParse(request.body)

  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const execution = await executePaperTrade({
      address: request.params.address,
      ...parsed.data,
    })
    const wallet = await getWalletSummary(request.params.address)
    response.json({ execution, wallet })
  } catch (error) {
    response.status(400).json({ error: getErrorMessage(error) })
  }
})

app.post('/api/wallets/:address/reset', async (request, response) => {
  try {
    resetWallet(request.params.address)
    const wallet = await getWalletSummary(request.params.address)
    response.json({ wallet })
  } catch (error) {
    response.status(500).json({ error: getErrorMessage(error) })
  }
})

if (process.env.NODE_ENV === 'production') {
  const clientDir = process.env.CLIENT_DIST_DIR
    ? path.resolve(process.env.CLIENT_DIST_DIR)
    : path.resolve(__dirname, '../../../dist/client')

  app.use(express.static(clientDir))
  app.use((_request, response) => {
    response.sendFile(path.join(clientDir, 'index.html'))
  })
}

app.listen(port, () => {
  console.log(`Paper trading server listening on http://localhost:${port}`)
})

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unexpected server error'
}
