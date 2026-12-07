import { Dom, Formatador } from './dom.js';

function calcularTeto(maxRaw) {
  if (!maxRaw || maxRaw <= 0) return 10;
  const mag = 10 ** Math.floor(Math.log10(maxRaw));
  const norm = maxRaw / mag;
  if (norm <= 1) return mag;
  if (norm <= 1.5) return 1.5 * mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 2.5) return 2.5 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

/**
 * Gráfico de barras horizontais MD3 (usado em DRE, Vendas e Saúde Hídrica).
 */
export function renderBarListChart(container, items = [], emptyMessage = 'Sem dados para exibir.') {
  if (!container) return;
  Dom.limpar(container);
  if (!items.length) {
    container.appendChild(Dom.criar('p', emptyMessage, 'empty-state'));
    return;
  }

  const maxVal = Math.max(...items.map((i) => Number(i.value) || 0), 1);
  const list = Dom.criar('div', '', 'chart-bars');

  items.forEach((it, idx) => {
    const val = Math.max(0, Number(it.value) || 0);
    const pct = it.percent !== undefined ? it.percent : (val / maxVal) * 100;
    const item = Dom.criar('div', '', 'chart-bar-item');
    const meta = Dom.criar('div', '', 'chart-bar-meta');
    meta.append(
      Dom.criar('span', it.label, 'chart-bar-name'),
      Dom.criar('span', it.valueLabel ?? Formatador.numero(val, 1), 'chart-bar-val')
    );

    const track = Dom.criar('div', '', 'chart-bar-track');
    const fill = Dom.criar('div', '', 'chart-bar-fill');
    fill.style.width = `${Math.max(val > 0 ? 3 : 0, Math.min(100, pct))}%`;
    fill.style.backgroundColor = it.color || `var(--chart-c${(idx % 4) + 1})`;
    track.appendChild(fill);

    item.append(meta, track);
    list.appendChild(item);
  });

  container.appendChild(list);
}

function criarEixoYFixoSvg({ padLeft, svgH, baseY, plotH, maxVal, formatTick }) {
  const ns = 'http://www.w3.org/2000/svg';
  const ySvg = document.createElementNS(ns, 'svg');
  ySvg.setAttribute('viewBox', `0 0 ${padLeft} ${svgH}`);
  ySvg.setAttribute('class', 'chart-y-axis-svg');
  ySvg.style.width = `${padLeft}px`;
  ySvg.style.height = `${svgH}px`;

  const axisX = padLeft - 2;
  const vLine = document.createElementNS(ns, 'line');
  vLine.setAttribute('x1', String(axisX));
  vLine.setAttribute('y1', String(baseY - plotH));
  vLine.setAttribute('x2', String(axisX));
  vLine.setAttribute('y2', String(baseY));
  vLine.setAttribute('stroke', 'var(--outline-variant)');
  vLine.setAttribute('stroke-width', '1');
  ySvg.appendChild(vLine);

  for (let i = 0; i <= 4; i += 1) {
    const frac = i / 4;
    const y = baseY - frac * plotH;
    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', String(axisX - 6));
    lbl.setAttribute('y', (y + 3.5).toFixed(1));
    lbl.setAttribute('text-anchor', 'end');
    lbl.setAttribute('class', 'svg-axis-label');
    lbl.textContent = formatTick(maxVal * frac);
    ySvg.appendChild(lbl);
  }
  return ySvg;
}

/**
 * Gráfico SVG comparativo de barras duplas (ex.: Projetado vs. Realizado) com eixo Y fixo.
 */
export function renderDualBarSvgChart(
  container,
  series = [],
  { leftLabel = 'Projetado', rightLabel = 'Realizado', unit = '', emptyMessage = 'Sem dados para o gráfico.' } = {}
) {
  if (!container) return;
  Dom.limpar(container);
  if (!series.length) {
    container.appendChild(Dom.criar('p', emptyMessage, 'empty-state'));
    return;
  }

  const ns = 'http://www.w3.org/2000/svg';
  const maxRaw = Math.max(...series.flatMap((s) => [Number(s.left) || 0, Number(s.right) || 0]), 1);
  const maxVal = calcularTeto(maxRaw);

  const padLeft = 48;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 30;
  const svgH = 210;
  const plotH = svgH - padTop - padBottom;
  const baseY = padTop + plotH;
  const svgW = Math.max(460, 16 + series.length * 46);
  const plotW = svgW - 8 - padRight;

  const ySvg = criarEixoYFixoSvg({
    padLeft,
    svgH,
    baseY,
    plotH,
    maxVal,
    formatTick: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Formatador.numero(v, 0)),
  });

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
  svg.setAttribute('class', 'week-chart-svg');
  svg.style.width = `${svgW}px`;
  svg.style.minWidth = `${svgW}px`;
  svg.style.height = `${svgH}px`;

  for (let i = 0; i <= 4; i += 1) {
    const frac = i / 4;
    const y = baseY - frac * plotH;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', '0');
    line.setAttribute('y1', y.toFixed(1));
    line.setAttribute('x2', String(svgW - padRight));
    line.setAttribute('y2', y.toFixed(1));
    line.setAttribute('stroke', 'var(--outline-variant)');
    line.setAttribute('stroke-opacity', i === 0 ? '0.8' : '0.35');
    if (i > 0) line.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(line);
  }

  const slotW = plotW / series.length;
  const barW = Math.min(16, Math.max(4, slotW * 0.34));

  series.forEach((s, idx) => {
    const cx = 8 + idx * slotW + slotW / 2;
    const hL = ((Number(s.left) || 0) / maxVal) * plotH;
    const hR = ((Number(s.right) || 0) / maxVal) * plotH;

    const rL = document.createElementNS(ns, 'rect');
    rL.setAttribute('x', (cx - barW - 1.5).toFixed(1));
    rL.setAttribute('y', (baseY - hL).toFixed(1));
    rL.setAttribute('width', barW.toFixed(1));
    rL.setAttribute('height', Math.max(0, hL).toFixed(1));
    rL.setAttribute('rx', '3');
    rL.setAttribute('fill', 'var(--chart-c1)');
    const tL = document.createElementNS(ns, 'title');
    tL.textContent = `${s.label} — ${leftLabel}: ${Formatador.numero(s.left, 1)}${unit ? ` ${unit}` : ''}`;
    rL.appendChild(tL);
    svg.appendChild(rL);

    const rR = document.createElementNS(ns, 'rect');
    rR.setAttribute('x', (cx + 1.5).toFixed(1));
    rR.setAttribute('y', (baseY - hR).toFixed(1));
    rR.setAttribute('width', barW.toFixed(1));
    rR.setAttribute('height', Math.max(0, hR).toFixed(1));
    rR.setAttribute('rx', '3');
    rR.setAttribute('fill', 'var(--chart-c2)');
    const tR = document.createElementNS(ns, 'title');
    tR.textContent = `${s.label} — ${rightLabel}: ${Formatador.numero(s.right, 1)}${unit ? ` ${unit}` : ''}`;
    rR.appendChild(tR);
    svg.appendChild(rR);

    const txt = document.createElementNS(ns, 'text');
    txt.setAttribute('x', cx.toFixed(1));
    txt.setAttribute('y', String(svgH - 8));
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('class', 'svg-axis-label');
    txt.textContent = String(s.label);
    svg.appendChild(txt);
  });

  const legend = Dom.criar('div', '', 'chart-legend');
  const l1 = Dom.criar('span', '', 'chart-legend-item');
  const d1 = Dom.criar('span', '', 'chart-legend-dot');
  d1.style.backgroundColor = 'var(--chart-c1)';
  l1.append(d1, Dom.criar('span', `${leftLabel}${unit ? ` (${unit})` : ''}`));

  const l2 = Dom.criar('span', '', 'chart-legend-item');
  const d2 = Dom.criar('span', '', 'chart-legend-dot');
  d2.style.backgroundColor = 'var(--chart-c2)';
  l2.append(d2, Dom.criar('span', `${rightLabel}${unit ? ` (${unit})` : ''}`));

  legend.append(l1, l2);
  const layout = Dom.criar('div', '', 'chart-scroll-layout');
  layout.style.display = 'grid';
  layout.style.gridTemplateColumns = `${padLeft}px minmax(0, 1fr)`;
  layout.style.alignItems = 'start';
  const scrollWrapDual = Dom.criar('div', '', 'week-chart-scroll');
  scrollWrapDual.style.minWidth = '0';
  scrollWrapDual.style.overflowX = 'auto';
  scrollWrapDual.appendChild(svg);
  layout.append(ySvg, scrollWrapDual);
  container.append(legend, layout);
}

/**
 * Gráfico SVG de linha/tendência com eixo Y fixo.
 */
export function renderLineTrendSvgChart(
  container,
  points = [],
  { label = 'Série', color = 'var(--chart-c1)', emptyMessage = 'Sem medições suficientes para tendência.' } = {}
) {
  if (!container) return;
  Dom.limpar(container);
  if (points.length < 2) {
    container.appendChild(Dom.criar('p', emptyMessage, 'empty-state'));
    return;
  }

  const ns = 'http://www.w3.org/2000/svg';
  const maxRaw = Math.max(...points.map((p) => Number(p.value) || 0), 1);
  const maxVal = calcularTeto(maxRaw);

  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 28;
  const svgH = 190;
  const plotH = svgH - padTop - padBottom;
  const baseY = padTop + plotH;
  const svgW = Math.max(460, 24 + points.length * 46);
  const plotW = svgW - 12 - padRight;

  const ySvg = criarEixoYFixoSvg({
    padLeft,
    svgH,
    baseY,
    plotH,
    maxVal,
    formatTick: (v) => Formatador.numero(v, 1),
  });

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
  svg.setAttribute('class', 'week-chart-svg');
  svg.style.width = `${svgW}px`;
  svg.style.minWidth = `${svgW}px`;
  svg.style.height = `${svgH}px`;

  for (let i = 0; i <= 4; i += 1) {
    const frac = i / 4;
    const y = baseY - frac * plotH;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', '0');
    line.setAttribute('y1', y.toFixed(1));
    line.setAttribute('x2', String(svgW - padRight));
    line.setAttribute('y2', y.toFixed(1));
    line.setAttribute('stroke', 'var(--outline-variant)');
    line.setAttribute('stroke-opacity', i === 0 ? '0.8' : '0.35');
    if (i > 0) line.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(line);
  }

  const coords = points.map((p, idx) => {
    const x = 12 + (idx / (points.length - 1)) * plotW;
    const y = baseY - ((Number(p.value) || 0) / maxVal) * plotH;
    return { x, y, label: p.label };
  });

  const polyline = document.createElementNS(ns, 'polyline');
  polyline.setAttribute('fill', 'none');
  polyline.setAttribute('stroke', color);
  polyline.setAttribute('stroke-width', '2.5');
  polyline.setAttribute('stroke-linecap', 'round');
  polyline.setAttribute('stroke-linejoin', 'round');
  polyline.setAttribute('points', coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '));
  svg.appendChild(polyline);

  coords.forEach((c, idx) => {
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', c.x.toFixed(1));
    dot.setAttribute('cy', c.y.toFixed(1));
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', color);
    svg.appendChild(dot);

    if (coords.length <= 10 || idx % Math.ceil(coords.length / 8) === 0 || idx === coords.length - 1) {
      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', c.x.toFixed(1));
      txt.setAttribute('y', String(svgH - 8));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('class', 'svg-axis-label');
      txt.textContent = String(c.label);
      svg.appendChild(txt);
    }
  });

  const legend = Dom.criar('div', '', 'chart-legend');
  const l1 = Dom.criar('span', '', 'chart-legend-item');
  const d1 = Dom.criar('span', '', 'chart-legend-dot');
  d1.style.backgroundColor = color;
  l1.append(d1, Dom.criar('span', label));
  legend.appendChild(l1);

  const layout = Dom.criar('div', '', 'chart-scroll-layout');
  layout.style.display = 'grid';
  layout.style.gridTemplateColumns = `${padLeft}px minmax(0, 1fr)`;
  layout.style.alignItems = 'start';
  const scrollWrapLine = Dom.criar('div', '', 'week-chart-scroll');
  scrollWrapLine.style.minWidth = '0';
  scrollWrapLine.style.overflowX = 'auto';
  scrollWrapLine.appendChild(svg);
  layout.append(ySvg, scrollWrapLine);
  container.append(legend, layout);
}
