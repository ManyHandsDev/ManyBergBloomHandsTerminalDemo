// ---------------------------------------------------------------------------
// Lightweight keyword-based financial sentiment scorer
// Runs server-side on news headlines/summaries — no external dependencies.
// ---------------------------------------------------------------------------

const BULLISH: [RegExp, number][] = [
  [/\bbeat(s|ing)?\b/i, 0.6],
  [/\bexceed(s|ed|ing)?\b/i, 0.5],
  [/\bsurpass(es|ed|ing)?\b/i, 0.5],
  [/\bstrong(er|est)?\s+(earnings|revenue|growth|results|demand|quarter)/i, 0.7],
  [/\brecord\s+(high|revenue|earnings|profit|quarter)/i, 0.7],
  [/\b(surge|soar|rally|rallied|rallies|jump)(s|d|ed|ing)?\b/i, 0.6],
  [/\bupgrade[sd]?\b/i, 0.5],
  [/\bupside\b/i, 0.4],
  [/\boutperform/i, 0.5],
  [/\boverweight\b/i, 0.4],
  [/\bbuy\s+rat(e|ing)/i, 0.5],
  [/\brais(e[sd]?|ing)\s+(guidance|forecast|outlook|dividend|target|price)/i, 0.6],
  [/\b(profit|revenue|earnings|sales)\s+(growth|rose|increased|climbed|up)\b/i, 0.6],
  [/\boptimis(m|tic)\b/i, 0.5],
  [/\bbullish\b/i, 0.7],
  [/\bbreakout\b/i, 0.4],
  [/\bpositive\b/i, 0.3],
  [/\bgain(s|ed|ing)?\b/i, 0.3],
  [/\brecovery\b/i, 0.4],
  [/\breboun(d|ded|ding)\b/i, 0.4],
  [/\bapproval\b/i, 0.4],
  [/\bapproved\b/i, 0.4],
  [/\bpartnership\b/i, 0.3],
  [/\bacquisition\b/i, 0.3],
  [/\bbuyback\b/i, 0.3],
  [/\brepurchase\b/i, 0.3],
  [/\ball[- ]time\s+high/i, 0.7],
  [/\bexpansion\b/i, 0.3],
  [/\binnovation\b/i, 0.2],
  [/\bblockbuster\b/i, 0.5],
];

const BEARISH: [RegExp, number][] = [
  [/\bmiss(es|ed|ing)?\b/i, -0.6],
  [/\bfell\s+short\b/i, -0.5],
  [/\bshortfall\b/i, -0.5],
  [/\bweak(er|est|ness)?\s*(earnings|revenue|growth|results|demand|quarter)?/i, -0.5],
  [/\b(plunge|crash|tumble|slump|tank|sink|dive|plummet)(s|d|ed|ing)?\b/i, -0.7],
  [/\bdowngrade[sd]?\b/i, -0.5],
  [/\bdownside\b/i, -0.4],
  [/\bunderperform/i, -0.5],
  [/\bunderweight\b/i, -0.4],
  [/\bsell\s+rat(e|ing)/i, -0.5],
  [/\bcut(s|ting)?\s+(guidance|forecast|outlook|dividend|target|price|jobs)/i, -0.6],
  [/\blower(ed|ing)?\s+(guidance|forecast|outlook|target|price)/i, -0.5],
  [/\b(profit|revenue|earnings|sales)\s+(decline|fell|decreased|dropped|down)\b/i, -0.6],
  [/\bpessimis(m|tic)\b/i, -0.5],
  [/\bbearish\b/i, -0.7],
  [/\bnegative\b/i, -0.3],
  [/\bloss(es)?\b/i, -0.4],
  [/\brecession\b/i, -0.5],
  [/\bdefault(s|ed)?\b/i, -0.6],
  [/\bbankrupt(cy)?\b/i, -0.7],
  [/\blawsuit\b/i, -0.3],
  [/\bfraud\b/i, -0.6],
  [/\bscandal\b/i, -0.5],
  [/\bprobe\b/i, -0.3],
  [/\binvestigat(e|ion|ing)\b/i, -0.3],
  [/\brecall(s|ed)?\b/i, -0.4],
  [/\bwarning\b/i, -0.4],
  [/\bconcern(s|ed)?\b/i, -0.3],
  [/\brisk(s|y)?\b/i, -0.2],
  [/\buncertain(ty)?\b/i, -0.3],
  [/\bvolatil(e|ity)\b/i, -0.2],
  [/\blayoff(s)?\b/i, -0.5],
  [/\bfir(e[sd]?|ing)\s+\d+/i, -0.4],
  [/\bshutdown\b/i, -0.4],
  [/\bclos(e[sd]?|ing)\s+(plant|store|factory|facilit)/i, -0.5],
];

/**
 * Score a piece of text for financial sentiment.
 * Returns a number roughly in [-1, 1]. Not clamped — aggregated signals
 * can push beyond that range before final clamping.
 */
function scoreText(text: string): number {
  let score = 0;
  for (const [re, weight] of BULLISH) {
    if (re.test(text)) score += weight;
  }
  for (const [re, weight] of BEARISH) {
    if (re.test(text)) score += weight; // weights are already negative
  }
  return score;
}

export interface SentimentResult {
  sentiment: 'bullish' | 'bearish' | 'neutral';
  sentimentScore: number;
}

/**
 * Analyse a news article's headline and summary for financial sentiment.
 * Headline is weighted 2x since it carries the editorial signal.
 */
export function analyseSentiment(headline: string, summary?: string | null): SentimentResult {
  const headlineScore = scoreText(headline) * 2;
  const summaryScore = summary ? scoreText(summary) : 0;

  // Combine and normalise into [-1, 1]
  const raw = headlineScore + summaryScore;
  const score = Math.max(-1, Math.min(1, raw));

  let sentiment: SentimentResult['sentiment'];
  if (score > 0.1) sentiment = 'bullish';
  else if (score < -0.1) sentiment = 'bearish';
  else sentiment = 'neutral';

  return { sentiment, sentimentScore: Math.round(score * 1000) / 1000 };
}
