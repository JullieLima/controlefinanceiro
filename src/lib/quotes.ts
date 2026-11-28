/**
 * Cotações via brapi.dev (ações, FIIs, ETFs e fundos listados na B3).
 * No plano gratuito: 1 ativo por requisição, dados com ~30 min de atraso e 15.000 requisições/mês.
 * Crie um token grátis em https://brapi.dev e coloque em VITE_BRAPI_TOKEN.
 */
export interface Quote {
  ticker: string
  price: number
  change: number // variação do dia em R$
  changePct: number // variação do dia em %
  time: string | null
}

const TOKEN = (import.meta.env.VITE_BRAPI_TOKEN as string | undefined)?.trim()

export const hasQuoteToken = Boolean(TOKEN)

export async function fetchQuote(ticker: string): Promise<Quote> {
  const t = ticker.trim().toUpperCase()
  const url = `https://brapi.dev/api/quote/${encodeURIComponent(t)}${TOKEN ? `?token=${encodeURIComponent(TOKEN)}` : ''}`
  const res = await fetch(url)
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new Error('token inválido ou ausente')
    if (res.status === 404) throw new Error('ticker não encontrado')
    if (res.status === 429) throw new Error('limite de requisições atingido')
    throw new Error(`erro ${res.status}`)
  }
  const json = await res.json()
  const r = json?.results?.[0]
  if (!r || typeof r.regularMarketPrice !== 'number') throw new Error('sem cotação')
  return {
    ticker: t,
    price: r.regularMarketPrice,
    change: typeof r.regularMarketChange === 'number' ? r.regularMarketChange : 0,
    changePct: typeof r.regularMarketChangePercent === 'number' ? r.regularMarketChangePercent : 0,
    time: r.regularMarketTime ?? null,
  }
}

/** Busca vários tickers (uma requisição por ticker) e devolve o que deu certo e os erros */
export async function fetchQuotes(tickers: string[]) {
  const unique = Array.from(new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean)))
  const results = await Promise.allSettled(unique.map(fetchQuote))
  const quotes: Record<string, Quote> = {}
  const errors: Record<string, string> = {}
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') quotes[unique[i]] = r.value
    else errors[unique[i]] = r.reason instanceof Error ? r.reason.message : 'falha'
  })
  return { quotes, errors }
}
