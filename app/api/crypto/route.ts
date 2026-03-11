import { NextResponse } from 'next/server';
import type { CryptoQuote } from '@/shared/types';
import type { CoinGeckoQuoteRaw } from '@/market-data/types';
import { fetchCryptoQuotes } from '@/market-data/clients/coingecko';
import { shouldUseMockData, generateCryptoQuotes } from '@/market-data/mock';

const DEFAULT_IDS = [
  'bitcoin', 'ethereum', 'tether', 'binancecoin', 'solana',
  'ripple', 'usd-coin', 'cardano', 'dogecoin', 'avalanche-2',
  'polkadot', 'chainlink', 'polygon', 'litecoin', 'uniswap',
];

function mapRawToQuote(raw: CoinGeckoQuoteRaw): CryptoQuote {
  return {
    id: raw.id,
    symbol: raw.symbol.toUpperCase(),
    name: raw.name,
    price: raw.current_price,
    marketCap: raw.market_cap,
    volume24h: raw.total_volume,
    change24h: raw.price_change_24h,
    changePercent24h: raw.price_change_percentage_24h,
    rank: raw.market_cap_rank,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ids = searchParams.get('ids')?.split(',') ?? DEFAULT_IDS;

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateCryptoQuotes(ids) });
  }

  try {
    const raw = await fetchCryptoQuotes(ids);
    const data: CryptoQuote[] = raw.map(mapRawToQuote);
    return NextResponse.json({ data });
  } catch (error) {
    console.error('CoinGecko API failed, falling back to mock:', error);
    return NextResponse.json({ data: generateCryptoQuotes(ids) });
  }
}
