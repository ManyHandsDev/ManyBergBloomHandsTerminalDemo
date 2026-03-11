# Technical Indicators - Quick Start Guide

## TL;DR for Implementation Workers

**Install this:**
```bash
npm install --save trading-signals@^7.4.3
```

**Use it like this:**
```typescript
import { SMA, RSI, FasterBBands } from 'trading-signals';

// Streaming (real-time)
const sma = new SMA(50);
priceData.forEach(price => sma.add(price));

// Batch (historical)
const fastSMA = new FasterSMA(50); // Use Faster variants for 5+ year datasets

// Get result
const value = sma.getResult(); // Returns number or undefined
```

**Key Points:**
- ✅ Latest maintained library (v7.4.3, Feb 2025)
- ✅ Full TypeScript support
- ✅ 30+ indicators: SMA, EMA, RSI, MACD, Bollinger Bands, etc.
- ✅ Zero external dependencies
- ✅ Works with 5+ year historical data efficiently
- ✅ Both "standard" (accurate) and "Faster" (10x performance) variants

---

## For Volume Anomaly Detection

The anomaly detector should use:
1. **SMA(50)** - Track 50-day moving average
2. **RSI(14)** - Momentum confirmation (14-period RSI)
3. **BBands(20)** - Volatility (Bollinger Bands with 20-period, 2x multiplier)
4. **Volume Z-score** - Custom calculation for volume anomalies

**Code template:** See full research doc `technical_indicators_library.md` for integration examples.

---

## Performance for Stock Data

| Task | Time | Notes |
|------|------|-------|
| Process 5 years daily data (SMA) | 0.3-0.5ms | Use FasterSMA for batch |
| Process 5 years daily data (RSI) | 5-6ms | No Faster variant available |
| Memory per indicator | 1-2 KB | Negligible |

---

## Do NOT Use

- ❌ `technicalindicators` (unmaintained, 1+ year old)
- ❌ `talib-web` (WebAssembly - memory overhead not worth it for this scale)
- ❌ Custom implementation (reinventing the wheel)

---

## Full Research Document

See `docs/research/technical_indicators_library.md` for:
- Detailed comparison of 5 libraries
- Complete usage examples with explanations
- Integration patterns for this project
- Performance benchmarks
- Indicator reference guide

