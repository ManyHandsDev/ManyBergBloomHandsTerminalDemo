# Chart Implementation Checklist

Complete guide for implementing OSA.tsx, SKEW.tsx, IYC.tsx, BTST.tsx, FEDS.tsx screens.

---

## Quick Decision Tree

```
Does the chart display real-time candlestick/OHLC data?
  → YES: Use lightweight-charts (pattern: GP.tsx)
  → NO: Continue...

Does the chart show a simple time-series line or curve?
  → YES: Use lightweight-charts if it's an equity curve, else D3
  → NO: Continue...

Is it a custom financial visualization (payoff, yield curve, dot plot)?
  → YES: Use D3.js (pattern: GC.tsx)
  → NO: Continue...

Fallback: D3.js (most flexible for Bloomberg Terminal styling)
```

---

## Implementation Order & Effort

| Screen | Type | Pattern | Dependencies | Est. Effort | Status |
|--------|------|---------|--------------|------------|--------|
| **OSA** | Payoff diagram | D3 + area fills | d3 (exists) | 3-4h | Not started |
| **BTST** | Equity curve | lightweight-charts | lwc (exists) | 2-3h | Not started |
| **IYC** | Yield curve overlay | D3 multi-series | d3 (exists) | 3-4h | Not started |
| **FEDS** | Dot plot (complex) | D3 + jitter + grouping | d3 (exists) | 4-5h | Not started |
| **SKEW** | Volatility skew | D3 multi-series | d3 (exists) | 3-4h | Not started |

**Total estimated effort:** 15-20 hours

---

## Step 1: Implement OSA.tsx (Option Payoff Diagrams)

### Files to Create
- `functions/options/OSA.tsx`

### Pattern
- Copy structure from `functions/fixed-income/GC.tsx`
- Add D3 area fills (profit/loss regions)
- Add strike price input control

### Checklist
- [ ] Create file `functions/options/OSA.tsx`
- [ ] Import D3, useRef, useEffect, FunctionScreenProps
- [ ] Create `renderPayoffChart()` function (pure, reusable)
- [ ] Implement xScale (stock price), yScale (payoff)
- [ ] Add xAxis, yAxis (reference: GC.tsx)
- [ ] Create line generator for payoff curve
- [ ] Add profit area (green, above y=0)
- [ ] Add loss area (red, below y=0)
- [ ] Add zero-line (dashed, reference)
- [ ] Add strike price input in header
- [ ] Test with multiple strike prices
- [ ] Update `functions/options/index.ts` to export real OSA (not stub)

### Reference Code
See: `docs/research/chart_patterns_quickref.md` → "D3 Area Chart with P&L Shading"

### Expected Output
- Chart with payoff curve (straight line for call option)
- Green shaded area above zero (profit region)
- Red shaded area below zero (loss region)
- Dashed zero-line for reference
- Strike price input that regenerates chart

---

## Step 2: Implement BTST.tsx (Backtester Equity Curve)

### Files to Create
- `functions/portfolio/BTST.tsx`

### Pattern
- Copy structure from `functions/equity/GP.tsx`
- Simplify: remove candlestick + histogram, keep only line
- Add performance metrics (Sharpe, max drawdown)

### Checklist
- [ ] Create file `functions/portfolio/BTST.tsx`
- [ ] Import lightweight-charts (createChart, LineData, ColorType, etc.)
- [ ] Import useRef, useEffect, FunctionScreenProps
- [ ] Generate mock equity curve data (252 trading days)
- [ ] Create createChart() with dark theme settings (copy GP.tsx)
- [ ] Add line series with color #00CC00 (green)
- [ ] Implement resize handler (reference: GP.tsx)
- [ ] Generate performance metrics from curve
  - [ ] Total return %
  - [ ] Max drawdown %
  - [ ] Sharpe ratio
  - [ ] Win rate
- [ ] Display metrics in header or panel below chart
- [ ] Update `functions/portfolio/index.ts` to export real BTST (not stub)

### Reference Code
See: `docs/research/chart_patterns_quickref.md` → "lightweight-charts Line Chart (BTST.tsx)"

### Expected Output
- Smooth uptrending line chart
- Dark theme with gridlines
- Crosshair on hover
- Performance stats displayed
- Responsive to window resize

---

## Step 3: Implement IYC.tsx (Interactive Yield Curve)

### Files to Create
- `functions/fixed-income/IYC.tsx`

### Pattern
- Copy entire `functions/fixed-income/GC.tsx` structure
- Modify to show two curves (today vs. comparison date)
- Add date picker for comparison

### Checklist
- [ ] Create file `functions/fixed-income/IYC.tsx`
- [ ] Copy GC.tsx implementation entirely
- [ ] Add state for comparison curve toggle
- [ ] Add date picker input for comparison date
- [ ] Modify renderChart to accept two series (current + comparison)
- [ ] Use different colors: #00CC00 for today, #FF9900 for comparison
- [ ] Update legend to show curve dates
- [ ] Calculate and display spread (10Y - 2Y) for both curves
- [ ] Add "Curve Shape" indicator (Normal/Inverted/Flat) for both curves
- [ ] Update `functions/fixed-income/index.ts` to export real IYC (not stub)

### Reference Code
See: `docs/research/chart_patterns_quickref.md` → "D3 Multi-Series Line Chart"

### Expected Output
- Two overlaid yield curves (green for today, orange for comparison)
- Maturities on X-axis (3M, 6M, 1Y, 2Y, 5Y, 10Y, 30Y)
- Yield % on Y-axis
- Curve shape classifications
- 10Y-2Y spread comparison

---

## Step 4: Implement FEDS.tsx (Fed Monitor Dot Plot)

### Files to Create
- `functions/economics/FEDS.tsx`

### Pattern
- Use D3.js custom SVG (most complex)
- Copy axis/grid logic from GC.tsx
- Add scatter plot with jitter
- Reference: https://rubenhm.org/blog/2017/01/03/fomc-dotplot-with-d3-and-python/

### Checklist
- [ ] Create file `functions/economics/FEDS.tsx`
- [ ] Import D3, useRef, useEffect, FunctionScreenProps
- [ ] Define data structure: { year, rate, participant, group }
- [ ] Create `renderDotPlot()` function
- [ ] Implement X-scale as band scale (ordinal) for years
- [ ] Implement Y-scale as linear scale for fed rate (0-6%)
- [ ] Create point scale inside each band for jitter positioning
- [ ] Add color coding by group (hawk=#FF4444, dove=#4444FF, neutral=#CCCC44)
- [ ] Plot dots with radius 4px
- [ ] Add median line overlay (dashed)
- [ ] Add tooltips on hover (participant name + rate)
- [ ] Update `functions/economics/index.ts` to export real FEDS (not stub)

### Reference Code
See: `docs/research/chart_patterns_quickref.md` → "D3 Scatter Plot with Jitter"

### Expected Output
- Four year columns (2025, 2026, 2027, Long-Run)
- ~18-19 dots per column (FOMC participants)
- Color-coded by hawk/dove/neutral stance
- Median line connecting column medians
- Interactive hover showing participant details

---

## Step 5: Implement SKEW.tsx (Volatility Skew)

### Files to Create
- `functions/options/SKEW.tsx`

### Pattern
- Copy `functions/fixed-income/IYC.tsx` (multi-series overlay)
- Three series: 25-delta call IV, ATM IV, 25-delta put IV
- X-axis: strike price (moneyness), Y-axis: implied volatility %

### Checklist
- [ ] Create file `functions/options/SKEW.tsx`
- [ ] Copy GC.tsx implementation as base
- [ ] Define data structure for volatility surface
- [ ] Create three series (25-call, ATM, 25-put)
- [ ] Use colors:
  - [ ] 25-delta call: #00CC00 (green)
  - [ ] ATM: #CCCCCC (white)
  - [ ] 25-delta put: #FF0000 (red)
- [ ] X-axis: moneyness from 0.80 to 1.20 (0.05 increments)
- [ ] Y-axis: IV % from 10% to 50%
- [ ] Add skew shape classification (positive/negative/symmetric)
- [ ] Add ticker selector in header
- [ ] Update `functions/options/index.ts` to export real SKEW (not stub)

### Reference Code
See: `docs/research/chart_patterns_quickref.md` → "D3 Multi-Series Line Chart"

### Expected Output
- Three IV curves overlaid
- X-axis showing moneyness (0.80, 0.90, 1.00, 1.10, 1.20)
- Y-axis showing IV percentage
- Clear skew shape visible
- Legend showing which color = which strike

---

## Testing Checklist (All Screens)

### Functionality
- [ ] Chart renders without errors
- [ ] Responsive to window resize
- [ ] Data updates when inputs change
- [ ] Dark theme colors applied correctly
- [ ] No console errors

### Styling
- [ ] Matches Bloomberg Terminal aesthetic
- [ ] Uses bb-* color tokens (amber, green, red, muted, etc.)
- [ ] Font: monospace (Fira Code, Cascadia Code, Courier New)
- [ ] Axes and labels readable
- [ ] Grid lines at appropriate opacity

### Integration
- [ ] Panel header shows code + name
- [ ] Ticker displayed in header (if applicable)
- [ ] No unused imports
- [ ] Proper TypeScript types
- [ ] Follows project architecture.md patterns

### Performance
- [ ] Chart renders < 200ms
- [ ] No memory leaks (useEffect cleanup)
- [ ] Resize handler works smoothly
- [ ] No render thrashing

---

## Debugging Guide

### Chart Not Showing?
1. Check container element exists: `console.log(containerRef.current)`
2. Check container has dimensions: `clientWidth > 0` and `clientHeight > 0`
3. Check data is not empty: `console.log(data.length)`
4. Check SVG or chart object was created

### Data Points Not Plotting?
1. Verify data structure matches expected format
2. Check scale domains include data range:
   ```tsx
   console.log('Data min/max:', d3.min(data, d => d.value), d3.max(data, d => d.value));
   console.log('Scale domain:', xScale.domain(), yScale.domain());
   ```
3. Check line/area generators have correct accessors

### Axes Overlapping Labels?
1. Increase margin bottom/left:
   ```tsx
   const margin = { top: 30, right: 50, bottom: 60, left: 70 };
   ```
2. Rotate x-axis labels if categorical
3. Reduce font size: `.style('font-size', '10px')`

### Colors Wrong?
1. Verify color hex codes are correct (check Bloomberg theme)
2. Check opacity values: `#00CC0040` = 25% opacity
3. Ensure SVG element has `attr('fill', color)` not CSS class

### Memory Leak on Resize?
1. Add cleanup to useEffect:
   ```tsx
   return () => {
     window.removeEventListener('resize', handleResize);
     chart?.remove(); // lightweight-charts
     d3.select(container).selectAll('*').remove(); // D3
   };
   ```

---

## File Checklist

### To Update
- [ ] `functions/options/index.ts` — export real OSA + SKEW (not stub)
- [ ] `functions/fixed-income/index.ts` — export real IYC (not stub)
- [ ] `functions/economics/index.ts` — export real FEDS (not stub)
- [ ] `functions/portfolio/index.ts` — export real BTST (not stub)

### To Create
- [ ] `functions/options/OSA.tsx` — Option payoff diagrams
- [ ] `functions/options/SKEW.tsx` — Volatility skew curves
- [ ] `functions/fixed-income/IYC.tsx` — Interactive yield curves
- [ ] `functions/economics/FEDS.tsx` — Fed monitor dot plots
- [ ] `functions/portfolio/BTST.tsx` — Backtester equity curves

---

## Success Criteria

✅ **All 5 screens functional:**
1. OSA renders payoff diagram with profit/loss shading
2. BTST renders equity curve with performance metrics
3. IYC renders two overlaid yield curves
4. FEDS renders FOMC dot plot with grouping
5. SKEW renders three IV curves with skew classification

✅ **Integration complete:**
- All screens exported from domain `index.ts` files
- Function registry automatically discovers them
- No console errors or TypeScript warnings

✅ **Styling consistent:**
- All use Bloomberg Terminal dark theme
- Colors match COLORS constant
- Fonts use project mono fonts
- Responsive to resize

✅ **Performance acceptable:**
- Initial render < 200ms
- Resize smooth (no jank)
- Hover interactions responsive
- No memory leaks

---

## Next Steps After Implementation

1. **Add real data fetching** — Replace mock data with API hooks
2. **Add interactivity** — Click/drag to adjust parameters
3. **Add export** — Download chart as PNG or CSV
4. **Add saved states** — Remember user preferences per screen
5. **Performance tune** — Profile with DevTools if needed

---

## Reference Documentation

- **Main Recommendation**: `docs/research/chart_library_selection.md`
- **Code Patterns**: `docs/research/chart_patterns_quickref.md`
- **Existing Patterns**:
  - D3 yield curve: `functions/fixed-income/GC.tsx`
  - lightweight-charts candlestick: `functions/equity/GP.tsx`
- **Bloomberg Theme**: `shared/constants.ts` (COLORS object)
- **Project Architecture**: `architecture.md`

---

**Created:** March 1, 2026
**Research Completed:** Yes
**Patterns Validated:** Yes
**Ready to Implement:** Yes ✅
