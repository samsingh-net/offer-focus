import { usd } from '../engine/format';
import type { LensKey, PeriodKey, Ranked } from '../engine/summary';
import { LENS_LABEL, PERIOD_LABEL } from '../engine/summary';

/**
 * Draws the shareable results card straight onto a canvas (no screenshot library,
 * no network). 1200 x 630 fits link previews and chat apps.
 */

export interface CardOptions {
  ranked: Ranked[];
  /** Index of each offer in the original list, for its colour. */
  colorIndex: Map<string, number>;
  lens: LensKey;
  period: PeriodKey;
  /** Replace company names with "Offer A", "Offer B". */
  hideNames: boolean;
  /** Replace dollar amounts with the percent gap to the leader. */
  hideAmounts: boolean;
  isSample: boolean;
}

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const INK = '#0e1117';
const PAPER = '#f7f8fb';
const MUTED = '#586075';
const INDEX = '#3547c8';
const TRACK = '#edeff5';
const OFFER_COLORS = ['#3547c8', '#b84d06', '#0b7a5f', '#a52f86'];
const FONT = '"Barlow", "Segoe UI", system-ui, sans-serif';
const FONT_NUM = '"Barlow Condensed", "Barlow", "Segoe UI", system-ui, sans-serif';

export function drawCard(canvas: HTMLCanvasElement, options: CardOptions): void {
  const scale = 2;
  canvas.width = CARD_WIDTH * scale;
  canvas.height = CARD_HEIGHT * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // The "barrel": dark band with the engraved focus scale.
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, CARD_WIDTH, 172);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 54px ${FONT_NUM}`;
  ctx.fillText(`${LENS_LABEL[options.lens]}, ${PERIOD_LABEL[options.period].toLowerCase()}`, 64, 92);
  ctx.fillStyle = '#aeb5c6';
  ctx.font = `400 24px ${FONT}`;
  ctx.fillText(
    options.isSample ? 'Fictional sample offers. Not real companies or real pay.' : 'My offers, compared with Offer Focus. Estimates only.',
    64,
    132,
  );
  // tick marks along the bottom of the band
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2;
  for (let x = 64; x <= CARD_WIDTH - 64; x += 16) {
    const major = (x - 64) % 80 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 172);
    ctx.lineTo(x, major ? 156 : 164);
    ctx.stroke();
  }
  ctx.fillStyle = '#9aa6ff'; // the cobalt index, lightened for the dark band
  ctx.beginPath();
  ctx.arc(CARD_WIDTH - 96, 84, 14, 0, Math.PI * 2);
  ctx.fill();

  const rows = options.ranked.slice(0, 4);
  const top = rows[0]?.value ?? 1;
  const tied = rows[1]?.behind === 0;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const rowHeight = 88;
  const startY = 222;
  const left = 64;
  const barLeft = 64;
  const barRight = CARD_WIDTH - 300;

  rows.forEach((entry, i) => {
    const y = startY + i * rowHeight;
    const color = OFFER_COLORS[options.colorIndex.get(entry.row.offer.id) ?? i] ?? OFFER_COLORS[0]!;
    const name = options.hideNames ? `Offer ${entry.row.letter}` : entry.row.name;

    ctx.fillStyle = INK;
    ctx.font = `600 28px ${FONT}`;
    const shown = fit(ctx, name, 520);
    ctx.fillText(shown, left, y + 26);
    const nameWidth = ctx.measureText(shown).width;
    ctx.fillStyle = MUTED;
    ctx.font = `400 22px ${FONT}`;
    ctx.fillText(entry.row.metroName, left + nameWidth + 16, y + 26);

    // bar
    roundRect(ctx, barLeft, y + 40, barRight - barLeft, 22, 6, TRACK);
    const width = Math.max(8, ((barRight - barLeft) * Math.max(0, entry.value)) / max);
    roundRect(ctx, barLeft, y + 40, width, 22, 6, color);

    // value
    ctx.textAlign = 'right';
    ctx.fillStyle = INK;
    ctx.font = `600 46px ${FONT_NUM}`;
    const valueText = options.hideAmounts
      ? i === 0 && !tied
        ? 'Leads'
        : percentGap(entry.value, top)
      : usd(entry.value);
    ctx.fillText(valueText, CARD_WIDTH - 64, y + 62);
    if (i === 0 && rows.length > 1 && !tied && !options.hideAmounts) {
      ctx.fillStyle = INDEX;
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText('Leads', CARD_WIDTH - 64, y + 20);
    }
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = MUTED;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('2027 federal and 2026 state tax rules, single filer. Cost of living: BEA Regional Price Parities. Made on my own device with Offer Focus.', 64, CARD_HEIGHT - 36);
}

/** Percent behind the leader, or a word when a percentage would be meaningless. */
function percentGap(value: number, top: number): string {
  if (Math.round(value - top) === 0) return 'Level';
  if (Math.abs(top) < 1000) return 'Behind';
  const pct = ((value - top) / Math.abs(top)) * 100;
  return Math.abs(pct) > 999 ? 'Behind' : `${pct.toFixed(1)}%`;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}
