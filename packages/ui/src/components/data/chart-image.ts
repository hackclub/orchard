import {
  areaBetween,
  barPath,
  chartTime,
  curve,
  seriesColor,
  stepOf,
  straight,
  straightBetween,
  timeTicks,
  valueScale,
  runsOf,
  type Spot,
  fitted
} from './chart';
import { layersOf, prepared } from './chart-data';
import { inkOf } from './chart-paint.svelte';
import type { ChartSeries, ChartThreshold, TimeChartProps } from './types';

type Picture = {
  title: string;
  series: readonly ChartSeries[];
  from: number;
  to: number;
  format: (value: number) => string;
  display?: TimeChartProps['display'];
  thresholds?: readonly ChartThreshold[];
  integer?: boolean;
  host: HTMLElement;
};

const WIDTH = 1200;
const PLOT = 420;
const PAD = 32;
const HEAD = 72;
const FOOT = 32;
const LEGEND = 28;
const RATIO = 2;

export async function chartImage(picture: Picture): Promise<Blob | null> {
  const { title, series, from, to, format, display = 'lines', thresholds = [], host } = picture;
  const probe = document.createElement('span');
  probe.style.display = 'none';
  host.append(probe);
  try {
    const ink = inkOf(probe);
    const font = getComputedStyle(host).fontFamily;
    const canvas = document.createElement('canvas');
    const pen = canvas.getContext('2d')!;
    const text = (size: number, weight = 400) => (pen.font = `${weight} ${size}px ${font}`);

    text(14);
    const names: { x: number; row: number; label: string; color: string }[] = [];
    let x = PAD;
    let row = 0;
    series.forEach((item, i) => {
      const label = item.label ?? item.id;
      const wide = pen.measureText(label).width + 44;
      if (x > PAD && x + wide > WIDTH - PAD) {
        x = PAD;
        row += 1;
      }
      names.push({ x, row, label, color: seriesColor(item, i) });
      x += wide;
    });

    const height = HEAD + PLOT + FOOT + (row + 1) * LEGEND + PAD;
    canvas.width = WIDTH * RATIO;
    canvas.height = height * RATIO;
    pen.scale(RATIO, RATIO);
    pen.fillStyle = ink('var(--bg-surface)');
    pen.fillRect(0, 0, WIDTH, height);
    pen.fillStyle = ink('var(--text-default)');
    text(20, 600);
    pen.fillText(title, PAD, 38);
    pen.fillStyle = ink('var(--text-muted)');
    text(14);
    const span = to - from;
    pen.fillText(`${chartTime(from, span)} to ${chartTime(to, span)}`, PAD, 60);

    const stacked = display === 'stacked' || display === 'stackedAreas';
    const barred = display === 'bars' || display === 'stacked';
    const step = stepOf(series, span, false);
    const widest = step * 2.5;
    const dense = series.some((item) => item.points.length > WIDTH * 2);
    const inside = (t: number) => t >= from && t <= to;
    const layers = layersOf(
      dense && !stacked
        ? series.map((item) => ({
            ...item,
            points: prepared(item.points, { from, to }, WIDTH, widest)
          }))
        : series,
      stacked,
      display === 'stacked'
    ).map((points) => points.filter((point) => inside(point.x)));
    const values = (
      stacked
        ? layers.flat().map(({ x, high }) => ({ x, y: high }))
        : series.flatMap((item) => [...item.points])
    ).flatMap(({ x, y }) => (y !== null && inside(x) ? [y] : []));
    const peak = values.reduce((most, value) => Math.max(most, value), 0);
    const lowest = values.reduce((least, value) => Math.min(least, value), 0);
    const scale = valueScale(
      peak,
      thresholds.map((item) => item.value),
      picture.integer ?? false,
      format,
      lowest
    );
    const gutter = Math.max(...scale.ticks.map((tick) => pen.measureText(tick.text).width)) + 16;
    const plot = WIDTH - PAD * 2 - gutter;
    const barWidth = Math.min(24, Math.max(1, (step / (span + step)) * plot * 0.72));
    const inset = barred ? barWidth / 2 : 0;
    const sx = (t: number) => inset + ((t - from) / span) * (plot - inset * 2);
    const sy = (value: number) => PLOT - ((value - scale.min) / (scale.max - scale.min)) * PLOT;

    pen.save();
    pen.translate(PAD, HEAD);
    pen.textBaseline = 'middle';
    pen.textAlign = 'right';
    for (const tick of scale.ticks) {
      pen.fillStyle = ink('var(--text-faint)');
      pen.fillText(tick.text, plot + gutter, sy(tick.value));
      pen.fillStyle = ink('var(--border-default)');
      pen.fillRect(0, sy(tick.value), plot, 1);
    }
    pen.textAlign = 'center';
    pen.fillStyle = ink('var(--text-faint)');
    for (const tick of timeTicks(from, to, plot)) pen.fillText(tick.text, sx(tick.t), PLOT + 20);
    pen.textAlign = 'left';

    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    const line = dense ? straight : curve;
    const area = dense ? straightBetween : areaBetween;
    layers.forEach((points, i) => {
      const color = ink(seriesColor(series[i], i));
      pen.fillStyle = color;
      pen.strokeStyle = color;
      if (barred) {
        const wide = stacked ? barWidth : barWidth / series.length;
        for (const p of points) {
          if (!p.y) continue;
          const left = sx(p.x) - barWidth / 2 + (stacked ? 0 : wide * i);
          pen.globalAlpha = 0.85;
          pen.fill(new Path2D(barPath(left, sy(p.high), wide, sy(p.low) - sy(p.high), 0)));
          pen.globalAlpha = 1;
        }
        return;
      }
      for (const run of runsOf(points, dense ? Infinity : widest)) {
        const top = run.map((p): Spot => [sx(p.x), sy(p.high)]);
        if (display !== 'lines') {
          const fade = pen.createLinearGradient(0, 0, 0, PLOT);
          fade.addColorStop(
            0,
            ink(`color-mix(in srgb, ${seriesColor(series[i], i)} 24%, transparent)`)
          );
          fade.addColorStop(
            1,
            ink(`color-mix(in srgb, ${seriesColor(series[i], i)} 2%, transparent)`)
          );
          if (stacked) pen.globalAlpha = 0.3;
          else pen.fillStyle = fade;
          pen.fill(
            new Path2D(
              area(
                top,
                run.map((p): Spot => [sx(p.x), sy(p.low)])
              )
            )
          );
          pen.globalAlpha = 1;
          pen.fillStyle = color;
        }
        pen.lineWidth = 2;
        pen.setLineDash(series[i].dashed ? [4, 4] : []);
        pen.stroke(new Path2D(line(top)));
        pen.setLineDash([]);
      }
    });
    for (const limit of thresholds) {
      if (limit.value < scale.min || limit.value > scale.max) continue;
      const tone = ink(`color-mix(in srgb, var(--status-${limit.tone}-solid) 55%, transparent)`);
      pen.strokeStyle = tone;
      pen.lineWidth = 1.5;
      pen.setLineDash([5, 4]);
      pen.stroke(new Path2D(`M0,${sy(limit.value)}H${plot}`));
      pen.setLineDash([]);
      pen.fillStyle = ink('var(--text-default)');
      pen.fillText(
        fitted(limit.label, plot - 8, (text) => pen.measureText(text).width),
        4,
        sy(limit.value) - 10
      );
    }
    pen.restore();

    pen.textBaseline = 'middle';
    for (const name of names) {
      const y = HEAD + PLOT + FOOT + 20 + name.row * LEGEND;
      pen.fillStyle = ink(name.color);
      pen.fillRect(name.x, y - 1, 14, 3);
      pen.fillStyle = ink('var(--text-default)');
      pen.fillText(name.label, name.x + 22, y);
    }
    return await new Promise((done) => canvas.toBlob(done, 'image/png'));
  } finally {
    probe.remove();
  }
}
