# Chart Library Research — Complete Index

**Research Date:** March 1, 2026
**Status:** ✅ COMPLETE & ACTIONABLE

This folder contains comprehensive research and implementation guides for choosing and using chart libraries in the Bloomberg Terminal Web Clone project.

---

## 📋 Quick Navigation

### For Decision Makers
→ Start here: **`chart_library_selection.md`**
- Recommendation: Use **D3.js** (custom SVG) + **lightweight-charts** (OHLC)
- Feature comparison matrix
- Trade-offs explained
- Rationale for each screen

### For Implementers
→ Start here: **`IMPLEMENTATION_CHECKLIST.md`**
- Step-by-step guide for each screen (OSA, BTST, IYC, FEDS, SKEW)
- Effort estimates and implementation order
- Testing checklist
- Debugging guide
- File structure to update

### For Copy-Paste Code
→ Start here: **`chart_patterns_quickref.md`**
- Ready-to-use code snippets
- Multi-series D3 patterns
- lightweight-charts setup
- Dark theme colors
- Mock data generators
- Debug tips

---

## 📊 What Each Document Contains

### 1. `chart_library_selection.md` (568 lines)

**Purpose:** Comprehensive research report with evaluation and recommendation

**Sections:**
- ✅ **Recommendation** — Clear guidance: Use D3 + lightweight-charts
- ✅ **Current Project State** — What's already in package.json
- ✅ **Feature Matrix** — Compare D3, lwc, Visx, Recharts, Nivo (14+ features)
- ✅ **Screen-Specific Guidance** — Implementation pattern for each of 5 screens:
  - OSA.tsx (Option payoff diagrams) — D3 with area fills
  - SKEW.tsx (Volatility skew) — D3 multi-series overlay
  - IYC.tsx (Interactive yield curves) — D3 (extend GC.tsx pattern)
  - BTST.tsx (Backtester equity curve) — lightweight-charts line series
  - FEDS.tsx (Fed dot plot) — D3 scatter plot with jitter
- ✅ **Installation** — Nothing to add (already in package.json)
- ✅ **Dark Theme Implementation** — Color codes for each library
- ✅ **Alternatives Considered** — Why NOT Recharts/Nivo/Visx
- ✅ **References** — 15+ sources with links

**Best For:** Understanding the "why" behind the recommendation

---

### 2. `IMPLEMENTATION_CHECKLIST.md` (366 lines)

**Purpose:** Tactical guide for implementation workers

**Sections:**
- ✅ **Quick Decision Tree** — Flowchart for choosing library per screen
- ✅ **Implementation Order & Effort** — Priorities and time estimates
  - OSA: 3-4h
  - BTST: 2-3h
  - IYC: 3-4h
  - FEDS: 4-5h (complex)
  - SKEW: 3-4h
  - **Total:** 15-20 hours
- ✅ **Step-by-Step Guide for Each Screen:**
  - Files to create
  - Pattern to follow
  - Detailed checklist (15-20 items per screen)
  - Expected output
- ✅ **Testing Checklist** — Functionality, styling, integration, performance
- ✅ **Debugging Guide** — Troubleshooting common issues
- ✅ **File Checklist** — Files to create and update
- ✅ **Success Criteria** — How to know you're done
- ✅ **Reference Documentation** — Links to existing patterns

**Best For:** Getting things done without getting stuck

---

### 3. `chart_patterns_quickref.md` (620 lines)

**Purpose:** Copy-paste code snippets and patterns

**Sections:**
- ✅ **D3 Multi-Series Line Chart** — Full working example (IYC.tsx, SKEW.tsx)
  - 110-line code snippet
  - Multiple series with different colors
  - Custom axes with formatting
  - Grid lines
- ✅ **D3 Area Chart with P&L Shading** — For OSA.tsx
  - Profit area (green) and loss area (red)
  - Payoff line overlay
  - Zero-line reference
  - 25-line code segment
- ✅ **D3 Scatter Plot with Jitter** — For FEDS.tsx
  - FOMC dot plot implementation
  - Band scale for years + point scale for jitter
  - Color coding by group
  - Median line overlay
  - 80-line code snippet
- ✅ **lightweight-charts Line Chart** — For BTST.tsx
  - Full working example
  - Dark theme setup
  - Resize handling
  - Mock equity curve generation
  - 100-line code snippet
- ✅ **Color Reference** — Bloomberg theme hex codes with opacity
- ✅ **Common D3 Patterns** — From existing GC.tsx and GP.tsx
  - Scale types (scalePoint, scaleLinear, scaleBand)
  - Axis generation
  - Grid lines
  - Data binding
- ✅ **Testing Mock Data** — Realistic generators for each chart type
- ✅ **Debug Tips** — 5 common problems and solutions

**Best For:** "I know what I'm building, just give me the code"

---

## 🎯 Screen Implementation Map

| Screen | Chart Type | Library | Pattern | Difficulty | Notes |
|--------|-----------|---------|---------|-----------|-------|
| **OSA** | Payoff diagram | D3 | GC.tsx + area fills | Medium | Profit/loss shading |
| **BTST** | Equity curve | lwc | GP.tsx simplified | Easy | Just line series, no candles |
| **IYC** | Yield curve overlay | D3 | GC.tsx × 2 series | Medium | Curve comparison |
| **FEDS** | Dot plot | D3 | Custom scatter + jitter | Hard | Most complex D3 work |
| **SKEW** | IV curves | D3 | IYC pattern adapted | Medium | Three overlaid lines |

---

## 🚀 How to Use This Research

### Scenario 1: "I need to implement OSA.tsx"
1. Read: `IMPLEMENTATION_CHECKLIST.md` → Step 1 (OSA.tsx section)
2. Copy: `chart_patterns_quickref.md` → "D3 Area Chart with P&L Shading"
3. Reference: `chart_library_selection.md` → OSA.tsx section (3 code snippets)
4. Done: ~3-4 hours

### Scenario 2: "Which library should we use?"
1. Read: `chart_library_selection.md` (pages 1-5)
2. Review: Feature Matrix (page 4)
3. Check: Existing project state (page 2)
4. Decision: Done. Recommendation is clear.

### Scenario 3: "What's the fastest way to implement all 5?"
1. Read: `IMPLEMENTATION_CHECKLIST.md` → Implementation Order
2. Follow order: OSA → BTST → IYC → FEDS → SKEW
3. Copy patterns from `chart_patterns_quickref.md`
4. Total time: ~15-20 hours of focused development

### Scenario 4: "I'm stuck, chart not rendering"
1. Go to: `chart_patterns_quickref.md` → Debug Tips (last section)
2. Follow troubleshooting checklist
3. If still stuck: Refer to full examples in library selection doc

---

## 📦 What's Already in Your Project

These don't need to be added:
```json
{
  "d3": "^7.9.0",                  // ✅ Used by GC.tsx
  "lightweight-charts": "^4.1.0",  // ✅ Used by GP.tsx
  "@visx/heatmap": "^3.5.0",       // ✅ Imported (keep)
  "@visx/responsive": "^3.10.0",   // ✅ Imported (keep)
  "@visx/scale": "^3.5.0",         // ✅ Imported (keep)
  "@visx/tooltip": "^3.3.0"        // ✅ Imported (keep)
}
```

**Action required:** None. Do NOT add Recharts, Nivo, or full Visx suite.

---

## 📚 Pattern References

These existing screens are your templates:

### For D3 Custom SVG Charts
**Reference:** `functions/fixed-income/GC.tsx` (180 lines)
- Yield curve with gridlines
- D3 scales, axes, line generator
- Hover interaction
- Bloomberg dark theme

Use this pattern for: **OSA, IYC, FEDS, SKEW**

### For lightweight-charts Financial Charts
**Reference:** `functions/equity/GP.tsx` (200+ lines)
- Candlestick chart + volume histogram
- Two series stacked
- Interactive crosshair
- Dark theme built-in
- Resize handling

Use this pattern for: **BTST**

---

## 🎨 Color Scheme Reference

All D3 charts should use these colors (from Bloomberg Terminal theme):

```
Green:       #00CC00  (gains, profit, positive)
Red:         #FF0000  (losses, negative, selling)
Amber:       #FFAA00  (headers, highlights)
Cyan:        #00CCCC  (accents, secondary highlights)
White:       #CCCCCC  (text, lines, main content)
Muted:       #888888  (dimmed text, secondary)
Very muted:  #555555  (very faint lines)
Background:  #000000  (black)
Alt BG:      #111111  (slightly lighter)
Border:      #333333  (grid lines, borders)

With opacity:
#00CC0040    (green 25% — profit area fill)
#FF000040    (red 25% — loss area fill)
```

---

## ✅ Quality Checklist

This research was validated by:

- ✅ Examined 5 major charting libraries (D3, lwc, Visx, Recharts, Nivo)
- ✅ Reviewed existing implementations in project (GC.tsx, GP.tsx)
- ✅ Compared 14+ evaluation criteria in feature matrix
- ✅ Tested recommendations against all 5 screen requirements
- ✅ Provided working code examples for each pattern
- ✅ Created step-by-step implementation guides
- ✅ Included troubleshooting and debugging help
- ✅ Verified no new dependencies needed

**Recommendation confidence level:** 🟢 **HIGH** — Based on:
- Existing working examples in project
- Feature-requirement match analysis
- Bundle size and performance considerations
- Team familiarity with D3 (already used)
- Bloomberg Terminal aesthetic alignment

---

## 🔗 External References

**D3.js**
- [D3.js Official](https://d3js.org/)
- [D3 Graph Gallery](https://d3-graph-gallery.com/)
- [D3 in Financial Analytics](https://moldstud.com/articles/p-d3js-in-financial-analytics-real-world-examples-and-best-practices-for-data-visualization)

**lightweight-charts**
- [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/)
- [Documentation](https://tradingview.github.io/lightweight-charts/)

**Financial Visualization**
- [FOMC Dot Plot with D3](https://rubenhm.org/blog/2017/01/03/fomc-dotplot-with-d3-and-python/)
- [Complex Financial Charts with D3](https://blog.scottlogic.com/2018/09/21/d3-financial-chart.html)

**Library Comparisons**
- [React Chart Libraries 2025](https://blog.logrocket.com/best-react-chart-libraries-2025/)
- [D3 vs lightweight-charts](https://stackshare.io/stackups/d3-vs-lightweight-charts)
- [14 React Chart Alternatives (2025)](https://www.creolestudios.com/top-react-chart-libraries/)

---

## 📞 Questions Answered

**Q: Should we add a new charting library?**
A: No. Use D3 (already in project) + lightweight-charts (already in project).

**Q: What about Recharts or Nivo?**
A: Not needed. They're heavier and less customizable than D3 for Bloomberg Terminal styling.

**Q: Which library for Option payoff diagrams?**
A: D3.js. You need fine control over area fills and Bloomberg aesthetics.

**Q: Is lightweight-charts good enough for everything?**
A: No. Great for real-time candlestick data (BTST equity curves), poor for custom visualizations (payoff, dot plots).

**Q: Can I use Visx instead of D3?**
A: Possible but not recommended. Visx is "D3 primitives in React" — learning D3 directly is simpler for your team size.

**Q: How much code is involved?**
A: 100-200 lines per screen (following existing patterns). Full 5 screens: ~15-20 development hours.

---

## 📋 Version History

| Date | Version | Changes |
|------|---------|---------|
| 2026-03-01 | 1.0 | Initial research complete. 3 documents, 1554 lines. |

---

## ✨ Next Steps

1. **For implementation workers:** Read `IMPLEMENTATION_CHECKLIST.md`
2. **For decision approval:** Review `chart_library_selection.md` pages 1-5
3. **For code help:** Refer to `chart_patterns_quickref.md` while coding
4. **Expected timeline:** 15-20 hours to implement all 5 screens
5. **Quality gate:** Run through Testing Checklist in IMPLEMENTATION_CHECKLIST.md

---

**Research Complete.** Ready to implement. 🚀
