'use client';

import { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import type { TreeMapNode } from '@/shared/types';
import { TreeMap } from '@/widgets/TreeMap';
import { createSeededRng } from '@/shared/seededRng';

// ---------------------------------------------------------------------------
// GICS hierarchy: Sector → Industry Group → Industry (with stocks)
// ---------------------------------------------------------------------------

interface IndustryStock {
  ticker: string;
  name: string;
  marketCap: number; // billions
}

interface IndustryDef {
  industry: string;
  stocks: IndustryStock[];
}

interface IndustryGroupDef {
  group: string;
  industries: IndustryDef[];
}

interface SectorDef {
  sector: string;
  groups: IndustryGroupDef[];
}

const GICS_HIERARCHY: SectorDef[] = [
  {
    sector: 'Information Technology',
    groups: [
      {
        group: 'Software & Services',
        industries: [
          {
            industry: 'Systems Software',
            stocks: [
              { ticker: 'MSFT', name: 'Microsoft', marketCap: 2820 },
              { ticker: 'ORCL', name: 'Oracle', marketCap: 330 },
              { ticker: 'PANW', name: 'Palo Alto Networks', marketCap: 110 },
            ],
          },
          {
            industry: 'Application Software',
            stocks: [
              { ticker: 'CRM', name: 'Salesforce', marketCap: 265 },
              { ticker: 'ADBE', name: 'Adobe', marketCap: 245 },
              { ticker: 'INTU', name: 'Intuit', marketCap: 175 },
              { ticker: 'NOW', name: 'ServiceNow', marketCap: 160 },
            ],
          },
          {
            industry: 'IT Consulting',
            stocks: [
              { ticker: 'ACN', name: 'Accenture', marketCap: 195 },
              { ticker: 'IBM', name: 'IBM', marketCap: 175 },
            ],
          },
        ],
      },
      {
        group: 'Semiconductors',
        industries: [
          {
            industry: 'Semiconductors',
            stocks: [
              { ticker: 'NVDA', name: 'NVIDIA', marketCap: 2400 },
              { ticker: 'AVGO', name: 'Broadcom', marketCap: 780 },
              { ticker: 'AMD', name: 'AMD', marketCap: 235 },
              { ticker: 'QCOM', name: 'Qualcomm', marketCap: 185 },
              { ticker: 'TXN', name: 'Texas Instruments', marketCap: 165 },
              { ticker: 'INTC', name: 'Intel', marketCap: 120 },
            ],
          },
          {
            industry: 'Semiconductor Equipment',
            stocks: [
              { ticker: 'AMAT', name: 'Applied Materials', marketCap: 145 },
              { ticker: 'LRCX', name: 'Lam Research', marketCap: 105 },
              { ticker: 'KLAC', name: 'KLA Corp', marketCap: 85 },
            ],
          },
        ],
      },
      {
        group: 'Hardware',
        industries: [
          {
            industry: 'Technology Hardware',
            stocks: [
              { ticker: 'AAPL', name: 'Apple', marketCap: 2950 },
              { ticker: 'DELL', name: 'Dell Technologies', marketCap: 75 },
              { ticker: 'HPQ', name: 'HP Inc', marketCap: 30 },
            ],
          },
          {
            industry: 'Communications Equipment',
            stocks: [
              { ticker: 'CSCO', name: 'Cisco Systems', marketCap: 210 },
              { ticker: 'MSI', name: 'Motorola Solutions', marketCap: 70 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Healthcare',
    groups: [
      {
        group: 'Pharma & Biotech',
        industries: [
          {
            industry: 'Pharmaceuticals',
            stocks: [
              { ticker: 'LLY', name: 'Eli Lilly', marketCap: 720 },
              { ticker: 'JNJ', name: 'Johnson & Johnson', marketCap: 380 },
              { ticker: 'ABBV', name: 'AbbVie', marketCap: 310 },
              { ticker: 'MRK', name: 'Merck', marketCap: 275 },
              { ticker: 'PFE', name: 'Pfizer', marketCap: 155 },
              { ticker: 'BMY', name: 'Bristol-Myers', marketCap: 105 },
            ],
          },
          {
            industry: 'Biotechnology',
            stocks: [
              { ticker: 'AMGN', name: 'Amgen', marketCap: 155 },
              { ticker: 'GILD', name: 'Gilead Sciences', marketCap: 100 },
              { ticker: 'VRTX', name: 'Vertex Pharma', marketCap: 105 },
              { ticker: 'REGN', name: 'Regeneron', marketCap: 95 },
            ],
          },
        ],
      },
      {
        group: 'Health Equipment',
        industries: [
          {
            industry: 'Life Sciences Tools',
            stocks: [
              { ticker: 'TMO', name: 'Thermo Fisher', marketCap: 205 },
              { ticker: 'DHR', name: 'Danaher', marketCap: 175 },
              { ticker: 'ISRG', name: 'Intuitive Surgical', marketCap: 150 },
            ],
          },
          {
            industry: 'Medical Devices',
            stocks: [
              { ticker: 'ABT', name: 'Abbott Labs', marketCap: 195 },
              { ticker: 'MDT', name: 'Medtronic', marketCap: 110 },
              { ticker: 'SYK', name: 'Stryker', marketCap: 120 },
            ],
          },
        ],
      },
      {
        group: 'Health Services',
        industries: [
          {
            industry: 'Managed Healthcare',
            stocks: [
              { ticker: 'UNH', name: 'UnitedHealth', marketCap: 480 },
              { ticker: 'ELV', name: 'Elevance Health', marketCap: 110 },
              { ticker: 'CI', name: 'Cigna', marketCap: 85 },
              { ticker: 'HUM', name: 'Humana', marketCap: 40 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Financials',
    groups: [
      {
        group: 'Banks',
        industries: [
          {
            industry: 'Diversified Banks',
            stocks: [
              { ticker: 'JPM', name: 'JPMorgan Chase', marketCap: 580 },
              { ticker: 'BAC', name: 'Bank of America', marketCap: 290 },
              { ticker: 'WFC', name: 'Wells Fargo', marketCap: 195 },
              { ticker: 'C', name: 'Citigroup', marketCap: 105 },
            ],
          },
          {
            industry: 'Investment Banking',
            stocks: [
              { ticker: 'GS', name: 'Goldman Sachs', marketCap: 145 },
              { ticker: 'MS', name: 'Morgan Stanley', marketCap: 145 },
            ],
          },
        ],
      },
      {
        group: 'Financial Services',
        industries: [
          {
            industry: 'Transaction Processing',
            stocks: [
              { ticker: 'V', name: 'Visa', marketCap: 530 },
              { ticker: 'MA', name: 'Mastercard', marketCap: 420 },
              { ticker: 'AXP', name: 'American Express', marketCap: 160 },
            ],
          },
          {
            industry: 'Financial Data',
            stocks: [
              { ticker: 'SPGI', name: 'S&P Global', marketCap: 140 },
              { ticker: 'BLK', name: 'BlackRock', marketCap: 115 },
              { ticker: 'ICE', name: 'ICE', marketCap: 80 },
            ],
          },
        ],
      },
      {
        group: 'Insurance',
        industries: [
          {
            industry: 'Multi-line Insurance',
            stocks: [
              { ticker: 'BRK.B', name: 'Berkshire Hathaway', marketCap: 890 },
              { ticker: 'PGR', name: 'Progressive', marketCap: 130 },
              { ticker: 'CB', name: 'Chubb Ltd', marketCap: 100 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Consumer Discretionary',
    groups: [
      {
        group: 'Retailing',
        industries: [
          {
            industry: 'Internet Retail',
            stocks: [
              { ticker: 'AMZN', name: 'Amazon', marketCap: 1950 },
            ],
          },
          {
            industry: 'Home Improvement',
            stocks: [
              { ticker: 'HD', name: 'Home Depot', marketCap: 370 },
              { ticker: 'LOW', name: "Lowe's", marketCap: 140 },
            ],
          },
          {
            industry: 'Specialty Retail',
            stocks: [
              { ticker: 'TJX', name: 'TJX Companies', marketCap: 115 },
              { ticker: 'ROST', name: 'Ross Stores', marketCap: 50 },
            ],
          },
        ],
      },
      {
        group: 'Autos & Consumer',
        industries: [
          {
            industry: 'Automobile Manufacturers',
            stocks: [
              { ticker: 'TSLA', name: 'Tesla', marketCap: 780 },
              { ticker: 'GM', name: 'General Motors', marketCap: 50 },
              { ticker: 'F', name: 'Ford Motor', marketCap: 45 },
            ],
          },
          {
            industry: 'Hotels & Restaurants',
            stocks: [
              { ticker: 'MCD', name: "McDonald's", marketCap: 210 },
              { ticker: 'SBUX', name: 'Starbucks', marketCap: 105 },
              { ticker: 'BKNG', name: 'Booking Holdings', marketCap: 145 },
              { ticker: 'MAR', name: 'Marriott', marketCap: 75 },
            ],
          },
          {
            industry: 'Apparel & Footwear',
            stocks: [
              { ticker: 'NKE', name: 'Nike', marketCap: 125 },
              { ticker: 'LULU', name: 'Lululemon', marketCap: 40 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Communication Services',
    groups: [
      {
        group: 'Media & Entertainment',
        industries: [
          {
            industry: 'Interactive Media',
            stocks: [
              { ticker: 'GOOGL', name: 'Alphabet', marketCap: 2100 },
              { ticker: 'META', name: 'Meta Platforms', marketCap: 1350 },
            ],
          },
          {
            industry: 'Movies & Entertainment',
            stocks: [
              { ticker: 'NFLX', name: 'Netflix', marketCap: 310 },
              { ticker: 'DIS', name: 'Walt Disney', marketCap: 195 },
              { ticker: 'WBD', name: 'Warner Bros Discovery', marketCap: 25 },
            ],
          },
        ],
      },
      {
        group: 'Telecom',
        industries: [
          {
            industry: 'Wireless Telecom',
            stocks: [
              { ticker: 'TMUS', name: 'T-Mobile US', marketCap: 195 },
              { ticker: 'VZ', name: 'Verizon', marketCap: 165 },
              { ticker: 'T', name: 'AT&T', marketCap: 135 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Industrials',
    groups: [
      {
        group: 'Capital Goods',
        industries: [
          {
            industry: 'Aerospace & Defense',
            stocks: [
              { ticker: 'RTX', name: 'RTX Corp', marketCap: 145 },
              { ticker: 'BA', name: 'Boeing', marketCap: 125 },
              { ticker: 'LMT', name: 'Lockheed Martin', marketCap: 115 },
              { ticker: 'GD', name: 'General Dynamics', marketCap: 75 },
            ],
          },
          {
            industry: 'Industrial Machinery',
            stocks: [
              { ticker: 'GE', name: 'GE Aerospace', marketCap: 195 },
              { ticker: 'CAT', name: 'Caterpillar', marketCap: 165 },
              { ticker: 'DE', name: 'Deere & Co', marketCap: 110 },
              { ticker: 'HON', name: 'Honeywell', marketCap: 140 },
            ],
          },
          {
            industry: 'Electrical Equipment',
            stocks: [
              { ticker: 'ETN', name: 'Eaton Corp', marketCap: 115 },
              { ticker: 'EMR', name: 'Emerson Electric', marketCap: 65 },
            ],
          },
        ],
      },
      {
        group: 'Transportation',
        industries: [
          {
            industry: 'Railroads',
            stocks: [
              { ticker: 'UNP', name: 'Union Pacific', marketCap: 150 },
              { ticker: 'CSX', name: 'CSX Corp', marketCap: 65 },
              { ticker: 'NSC', name: 'Norfolk Southern', marketCap: 55 },
            ],
          },
          {
            industry: 'Cargo & Logistics',
            stocks: [
              { ticker: 'UPS', name: 'United Parcel', marketCap: 105 },
              { ticker: 'FDX', name: 'FedEx', marketCap: 65 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Consumer Staples',
    groups: [
      {
        group: 'Food & Staples Retail',
        industries: [
          {
            industry: 'Hypermarkets',
            stocks: [
              { ticker: 'WMT', name: 'Walmart', marketCap: 560 },
              { ticker: 'COST', name: 'Costco', marketCap: 340 },
            ],
          },
        ],
      },
      {
        group: 'Food, Bev & Tobacco',
        industries: [
          {
            industry: 'Soft Drinks',
            stocks: [
              { ticker: 'KO', name: 'Coca-Cola', marketCap: 260 },
              { ticker: 'PEP', name: 'PepsiCo', marketCap: 230 },
            ],
          },
          {
            industry: 'Tobacco',
            stocks: [
              { ticker: 'PM', name: 'Philip Morris', marketCap: 180 },
              { ticker: 'MO', name: 'Altria Group', marketCap: 80 },
            ],
          },
          {
            industry: 'Packaged Foods',
            stocks: [
              { ticker: 'MDLZ', name: 'Mondelez', marketCap: 90 },
              { ticker: 'GIS', name: 'General Mills', marketCap: 40 },
            ],
          },
        ],
      },
      {
        group: 'Household Products',
        industries: [
          {
            industry: 'Household Products',
            stocks: [
              { ticker: 'PG', name: 'Procter & Gamble', marketCap: 380 },
              { ticker: 'CL', name: 'Colgate-Palmolive', marketCap: 75 },
              { ticker: 'KMB', name: 'Kimberly-Clark', marketCap: 45 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Energy',
    groups: [
      {
        group: 'Energy',
        industries: [
          {
            industry: 'Integrated Oil & Gas',
            stocks: [
              { ticker: 'XOM', name: 'Exxon Mobil', marketCap: 460 },
              { ticker: 'CVX', name: 'Chevron', marketCap: 290 },
            ],
          },
          {
            industry: 'Exploration & Production',
            stocks: [
              { ticker: 'COP', name: 'ConocoPhillips', marketCap: 135 },
              { ticker: 'EOG', name: 'EOG Resources', marketCap: 70 },
              { ticker: 'PXD', name: 'Pioneer Natural', marketCap: 55 },
            ],
          },
          {
            industry: 'Oil & Gas Equipment',
            stocks: [
              { ticker: 'SLB', name: 'Schlumberger', marketCap: 70 },
              { ticker: 'HAL', name: 'Halliburton', marketCap: 30 },
            ],
          },
          {
            industry: 'Refining',
            stocks: [
              { ticker: 'MPC', name: 'Marathon Petroleum', marketCap: 60 },
              { ticker: 'PSX', name: 'Phillips 66', marketCap: 55 },
              { ticker: 'VLO', name: 'Valero Energy', marketCap: 45 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Utilities',
    groups: [
      {
        group: 'Utilities',
        industries: [
          {
            industry: 'Electric Utilities',
            stocks: [
              { ticker: 'NEE', name: 'NextEra Energy', marketCap: 155 },
              { ticker: 'SO', name: 'Southern Co', marketCap: 95 },
              { ticker: 'DUK', name: 'Duke Energy', marketCap: 85 },
              { ticker: 'AEP', name: 'American Electric', marketCap: 50 },
              { ticker: 'D', name: 'Dominion Energy', marketCap: 45 },
            ],
          },
          {
            industry: 'Multi-Utilities',
            stocks: [
              { ticker: 'SRE', name: 'Sempra', marketCap: 50 },
              { ticker: 'EXC', name: 'Exelon', marketCap: 45 },
              { ticker: 'XEL', name: 'Xcel Energy', marketCap: 35 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Real Estate',
    groups: [
      {
        group: 'Equity REITs',
        industries: [
          {
            industry: 'Industrial REITs',
            stocks: [
              { ticker: 'PLD', name: 'Prologis', marketCap: 110 },
            ],
          },
          {
            industry: 'Telecom Tower REITs',
            stocks: [
              { ticker: 'AMT', name: 'American Tower', marketCap: 95 },
              { ticker: 'CCI', name: 'Crown Castle', marketCap: 45 },
            ],
          },
          {
            industry: 'Data Center REITs',
            stocks: [
              { ticker: 'EQIX', name: 'Equinix', marketCap: 75 },
              { ticker: 'DLR', name: 'Digital Realty', marketCap: 40 },
            ],
          },
          {
            industry: 'Retail REITs',
            stocks: [
              { ticker: 'SPG', name: 'Simon Property', marketCap: 50 },
              { ticker: 'O', name: 'Realty Income', marketCap: 45 },
            ],
          },
          {
            industry: 'Self-Storage REITs',
            stocks: [
              { ticker: 'PSA', name: 'Public Storage', marketCap: 55 },
              { ticker: 'EXR', name: 'Extra Space', marketCap: 35 },
            ],
          },
        ],
      },
    ],
  },
  {
    sector: 'Materials',
    groups: [
      {
        group: 'Materials',
        industries: [
          {
            industry: 'Industrial Gases',
            stocks: [
              { ticker: 'LIN', name: 'Linde', marketCap: 195 },
              { ticker: 'APD', name: 'Air Products', marketCap: 65 },
            ],
          },
          {
            industry: 'Specialty Chemicals',
            stocks: [
              { ticker: 'SHW', name: 'Sherwin-Williams', marketCap: 85 },
              { ticker: 'ECL', name: 'Ecolab', marketCap: 55 },
            ],
          },
          {
            industry: 'Metals & Mining',
            stocks: [
              { ticker: 'FCX', name: 'Freeport-McMoRan', marketCap: 60 },
              { ticker: 'NEM', name: 'Newmont', marketCap: 50 },
              { ticker: 'NUE', name: 'Nucor', marketCap: 35 },
            ],
          },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Build tree data at different drill levels
// ---------------------------------------------------------------------------

type DrillLevel = 'sector' | 'group' | 'industry';

interface BreadcrumbItem {
  label: string;
  level: DrillLevel;
  sectorIdx?: number;
  groupIdx?: number;
}

function buildSectorView(rng: () => number): TreeMapNode[] {
  return GICS_HIERARCHY.map((s) => {
    let totalCap = 0;
    let weightedChange = 0;
    for (const g of s.groups) {
      for (const ind of g.industries) {
        for (const stock of ind.stocks) {
          const change = (rng() - 0.45) * 6;
          totalCap += stock.marketCap;
          weightedChange += change * stock.marketCap;
        }
      }
    }
    return {
      name: s.sector,
      value: totalCap * 1e9,
      changePercent: Math.round((weightedChange / totalCap) * 100) / 100,
    };
  });
}

function buildGroupView(sectorIdx: number, rng: () => number): TreeMapNode[] {
  const sector = GICS_HIERARCHY[sectorIdx];
  if (!sector) return [];

  return sector.groups.map((g) => {
    let totalCap = 0;
    let weightedChange = 0;
    for (const ind of g.industries) {
      for (const stock of ind.stocks) {
        const change = (rng() - 0.45) * 6;
        totalCap += stock.marketCap;
        weightedChange += change * stock.marketCap;
      }
    }
    return {
      name: g.group,
      value: totalCap * 1e9,
      changePercent: Math.round((weightedChange / totalCap) * 100) / 100,
    };
  });
}

function buildIndustryView(
  sectorIdx: number,
  groupIdx: number,
  rng: () => number,
): TreeMapNode[] {
  const group = GICS_HIERARCHY[sectorIdx]?.groups[groupIdx];
  if (!group) return [];

  return group.industries.map((ind) => ({
    name: ind.industry,
    value: 0,
    changePercent: 0,
    children: ind.stocks.map((stock) => {
      const change = (rng() - 0.45) * 6;
      return {
        name: stock.name,
        ticker: stock.ticker,
        value: stock.marketCap * 1e9,
        changePercent: Math.round(change * 100) / 100,
      };
    }),
  }));
}

// ---------------------------------------------------------------------------
// Color Legend
// ---------------------------------------------------------------------------

function ColorLegend() {
  return (
    <div className="flex items-center gap-1 text-2xs font-mono text-bb-muted">
      <span className="text-bb-red">-5%</span>
      <div className="flex h-2.5">
        {Array.from({ length: 20 }, (_, i) => {
          const pct = -5 + (i / 19) * 10;
          const color =
            pct >= 0
              ? `rgb(${Math.round(26 + (0 - 26) * (pct / 5))}, ${Math.round(26 + (170 - 26) * (pct / 5))}, ${Math.round(26 + (0 - 26) * (pct / 5))})`
              : `rgb(${Math.round(26 + (170 - 26) * (-pct / 5))}, ${Math.round(26 + (0 - 26) * (-pct / 5))}, ${Math.round(26 + (0 - 26) * (-pct / 5))})`;
          return (
            <div
              key={i}
              className="w-2"
              style={{ backgroundColor: color, height: '100%' }}
            />
          );
        })}
      </div>
      <span className="text-bb-green">+5%</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// IMAP — Industry Map Screen
// ---------------------------------------------------------------------------

export default function IMAP({ panelId }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [breadcrumb, setBreadcrumb] = useState<BreadcrumbItem[]>([
    { label: 'GICS Sectors', level: 'sector' },
  ]);

  // Current view state
  const currentLevel = breadcrumb[breadcrumb.length - 1];

  // Build tree data for current drill level
  const treeData = useMemo(() => {
    // Recreate RNG with same seed + path for deterministic results at each level
    const pathKey = breadcrumb.map((b) => b.label).join('/');
    const rng = createSeededRng(`imap-gics-${pathKey}`);

    if (currentLevel.level === 'sector') {
      return buildSectorView(rng);
    }
    if (currentLevel.level === 'group' && currentLevel.sectorIdx !== undefined) {
      return buildGroupView(currentLevel.sectorIdx, rng);
    }
    if (
      currentLevel.level === 'industry' &&
      currentLevel.sectorIdx !== undefined &&
      currentLevel.groupIdx !== undefined
    ) {
      return buildIndustryView(currentLevel.sectorIdx, currentLevel.groupIdx, rng);
    }
    return [];
  }, [breadcrumb, currentLevel]);

  // Handle node click for drill-down
  const handleNodeClick = useCallback(
    (node: TreeMapNode) => {
      if (currentLevel.level === 'sector') {
        const sectorIdx = GICS_HIERARCHY.findIndex((s) => s.sector === node.name);
        if (sectorIdx >= 0) {
          setBreadcrumb((prev) => [
            ...prev,
            { label: node.name, level: 'group', sectorIdx },
          ]);
        }
      } else if (
        currentLevel.level === 'group' &&
        currentLevel.sectorIdx !== undefined
      ) {
        const sector = GICS_HIERARCHY[currentLevel.sectorIdx];
        const groupIdx = sector?.groups.findIndex((g) => g.group === node.name);
        if (groupIdx !== undefined && groupIdx >= 0) {
          setBreadcrumb((prev) => [
            ...prev,
            {
              label: node.name,
              level: 'industry',
              sectorIdx: currentLevel.sectorIdx,
              groupIdx,
            },
          ]);
        }
      }
      // At industry level, clicking a stock doesn't drill further
    },
    [currentLevel],
  );

  // Navigate breadcrumb
  const navigateTo = useCallback((index: number) => {
    setBreadcrumb((prev) => prev.slice(0, index + 1));
  }, []);

  // Observe container size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({ width: Math.floor(width), height: Math.floor(height) });
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">IMAP</span>
          <span className="text-bb-muted text-xs font-mono">Industry Map</span>
          <span className="text-bb-muted-2 text-2xs font-mono">GICS Classification</span>
        </div>
        <ColorLegend />
      </div>

      {/* Breadcrumb navigation */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0 text-2xs font-mono">
        {breadcrumb.map((crumb, i) => (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && <span className="text-bb-muted-2">&rsaquo;</span>}
            {i < breadcrumb.length - 1 ? (
              <button
                onClick={() => navigateTo(i)}
                className="text-bb-blue hover:text-bb-white underline"
              >
                {crumb.label}
              </button>
            ) : (
              <span className="text-bb-amber font-bold">{crumb.label}</span>
            )}
          </span>
        ))}

        {breadcrumb.length > 1 && (
          <button
            onClick={() => navigateTo(breadcrumb.length - 2)}
            className="ml-auto text-bb-muted hover:text-bb-white border border-bb-border px-1.5 py-px"
          >
            Back
          </button>
        )}
      </div>

      {/* Info bar */}
      <div className="flex items-center justify-between px-2 py-0.5 border-b border-bb-border shrink-0">
        <div className="text-2xs font-mono text-bb-muted">
          {currentLevel.level === 'sector' && 'Click a sector to drill into industry groups'}
          {currentLevel.level === 'group' && 'Click an industry group to see stocks'}
          {currentLevel.level === 'industry' && 'Showing individual stocks by industry'}
        </div>
        <div className="text-2xs font-mono text-bb-muted">
          {treeData.length} {currentLevel.level === 'industry' ? 'industries' : currentLevel.level === 'group' ? 'groups' : 'sectors'}
        </div>
      </div>

      {/* Treemap area */}
      <div ref={containerRef} className="flex-1 min-h-0 overflow-hidden">
        {dimensions.width > 0 && dimensions.height > 0 && (
          <TreeMap
            data={treeData}
            width={dimensions.width}
            height={dimensions.height}
            onNodeClick={handleNodeClick}
          />
        )}
      </div>
    </div>
  );
}
