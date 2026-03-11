import type { CryptoQuote } from '@/shared/types';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Realistic base data for top cryptocurrencies
const CRYPTO_DATA: { id: string; symbol: string; name: string; price: number; marketCap: number; volume: number; rank: number }[] = [
  { id: 'bitcoin',         symbol: 'BTC',  name: 'Bitcoin',          price: 62500,  marketCap: 1.22e12, volume: 28e9,  rank: 1 },
  { id: 'ethereum',        symbol: 'ETH',  name: 'Ethereum',         price: 3450,   marketCap: 415e9,   volume: 15e9,  rank: 2 },
  { id: 'tether',          symbol: 'USDT', name: 'Tether',           price: 1.00,   marketCap: 100e9,   volume: 55e9,  rank: 3 },
  { id: 'binancecoin',     symbol: 'BNB',  name: 'BNB',              price: 580,    marketCap: 89e9,    volume: 1.5e9, rank: 4 },
  { id: 'solana',          symbol: 'SOL',  name: 'Solana',           price: 145,    marketCap: 63e9,    volume: 2.8e9, rank: 5 },
  { id: 'ripple',          symbol: 'XRP',  name: 'XRP',              price: 0.62,   marketCap: 34e9,    volume: 1.2e9, rank: 6 },
  { id: 'usd-coin',        symbol: 'USDC', name: 'USD Coin',         price: 1.00,   marketCap: 33e9,    volume: 6e9,   rank: 7 },
  { id: 'cardano',         symbol: 'ADA',  name: 'Cardano',          price: 0.58,   marketCap: 20e9,    volume: 450e6, rank: 8 },
  { id: 'dogecoin',        symbol: 'DOGE', name: 'Dogecoin',         price: 0.15,   marketCap: 22e9,    volume: 1.1e9, rank: 9 },
  { id: 'avalanche-2',     symbol: 'AVAX', name: 'Avalanche',        price: 35.50,  marketCap: 13e9,    volume: 550e6, rank: 10 },
  { id: 'polkadot',        symbol: 'DOT',  name: 'Polkadot',         price: 7.20,   marketCap: 9.5e9,   volume: 280e6, rank: 11 },
  { id: 'chainlink',       symbol: 'LINK', name: 'Chainlink',        price: 18.50,  marketCap: 10.8e9,  volume: 650e6, rank: 12 },
  { id: 'polygon',         symbol: 'MATIC',name: 'Polygon',          price: 0.92,   marketCap: 8.5e9,   volume: 380e6, rank: 13 },
  { id: 'litecoin',        symbol: 'LTC',  name: 'Litecoin',         price: 72,     marketCap: 5.3e9,   volume: 320e6, rank: 14 },
  { id: 'uniswap',         symbol: 'UNI',  name: 'Uniswap',          price: 12.30,  marketCap: 7.4e9,   volume: 210e6, rank: 15 },
];

/**
 * Generate synthetic crypto quotes for all tracked coins.
 */
export function generateCryptoQuotes(ids?: string[]): CryptoQuote[] {
  const h = hash(new Date().toISOString().slice(0, 13)); // Hourly variation

  let seed = h;
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  const coins = ids
    ? CRYPTO_DATA.filter(c => ids.includes(c.id))
    : CRYPTO_DATA;

  return coins.map((coin) => {
    const volatility = coin.symbol === 'USDT' || coin.symbol === 'USDC' ? 0.001 : 0.03;
    const noise = (nextRandom() - 0.5) * 2 * volatility;
    const price = Math.round(coin.price * (1 + noise) * 100) / 100;
    const change24h = Math.round((price - coin.price) * 100) / 100;
    const changePercent24h = Math.round(noise * 10000) / 100;

    return {
      id: coin.id,
      symbol: coin.symbol,
      name: coin.name,
      price,
      marketCap: Math.round(coin.marketCap * (1 + noise)),
      volume24h: Math.round(coin.volume * (0.7 + nextRandom() * 0.6)),
      change24h,
      changePercent24h,
      rank: coin.rank,
    };
  });
}
