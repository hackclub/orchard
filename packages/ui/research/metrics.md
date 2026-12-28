# Metrics and charts

Decision: how a metric panel, a time chart and a sparkline look and behave, and which parts to copy from the best tools.

Read on 2026-12-28. Products first, then chart libraries. In the product notes M is measured in a browser, S is read in source and D is documented.

## Recommendation

| Part                  | What we do                                                                                                                                                   | Taken from            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| Drawing               | SVG up to 3,000 drawn points, canvas above. Each series is cut down to the pixels it has with LTTB, again after a zoom. Hover never repaints a series        | uPlot                 |
| Linked cross-hair     | The time is shared by every panel. The tooltip is only on the one under the pointer; the others move their line, dots and headline                           | PostHog, Grafana      |
| Tooltip               | 12 from the line, 12 px text, up to 5 series, solid. It is solid because it moves on every frame and also opens inside the full-size view                    | Grafana, shadcn       |
| Figures in the header | The big number follows the pointer, and goes back to its sum when it leaves                                                                                  | Apple Stocks          |
| Drag                  | Zooms by default. A switch or Shift makes it measure: start, end, change and percent. Under 12 px it is a click. Double-click goes back out                  | Grafana, Apple Stocks |
| Touch                 | One finger reads a value, two fingers measure                                                                                                                | Apple Stocks          |
| Compare               | The earlier period is dotted, in the same colour at half strength. The change sits beside the number, green or red only when `better` says which way is good | Honeycomb, PostHog    |
| Breakdown             | The largest 5 and then Other. A click shows one alone and the axis fits it, Alt-click hides one                                                              | Grafana, PostHog      |
| Not in front          | Other series at 30%                                                                                                                                          | Tremor                |
| Heatmap               | 1 px gaps, colour by the square root of the count, p50 and p95 lines on top, a dragged box to select                                                         | Grafana, Honeycomb    |
| Limits                | 1.5 px dashed line with a label and a 6% wash beyond it                                                                                                      | Datadog, R-CHART-5    |
| Missing data          | A gap, never 0 and never a line across                                                                                                                       | Datadog               |
| Live                  | New points slide in up to once a second. Pause holds the picture                                                                                             | R-CHART-10            |
| Full size             | The card grows into the view on a spring and shrinks back into its place. With reduced motion it only fades                                                  | Apple                 |

Left out: two axes on one chart, log scale, and 3D or glowing marks.

## Our own numbers

Production build, Chromium headless at 1440 × 900, 8 cores, no graphics card. The pointer moves on each of 240 frames.

| Points × series | Our script per move, median / p95 | Frame, median / p95, without blurred surfaces | With the docs' blurred bar and sidebar |
| --------------- | --------------------------------- | --------------------------------------------- | -------------------------------------- |
| 10,000 × 20     | 0.5 / 0.9 ms                      | 16.7 / 16.8 ms, 60 a second, 0 dropped        | 48 a second                            |
| 10,000 × 50     | 0.6 / 1.1 ms                      | not measured                                  | 45 a second                            |

The slower frames are not the chart: the trace puts them on the compositor, which draws `backdrop-filter` on the processor when there is no graphics card. The main thread takes about 7 ms of each frame. This was not checked on a machine with a graphics card.

Both series palettes pass the check for lightness, chroma, colour blindness and contrast on `#fffafa` and `#241919`.

# Products

## Datadog

Widget docs base: https://docs.datadoghq.com/dashboards/widgets/ (TS = /timeseries/, QV = /query_value/, TL = /top_list/, SG = /split_graph/)

- Linked cursor: "hovering over a graph creates a time-synced line on all other graphs", a line, tooltip not mentioned. D https://docs.datadoghq.com/dashboards/graph_insights/correlations/
- Modes: line, area, bars. Line style solid / dashed / dotted; stroke thin / normal / thick. D TS
- Newest incomplete interval is shaded and labelled "partial data" by default. D TS
- Automatic labels on peaks and troughs, on by default, max 3 per series, none when the graph has more than 6 series. Grouped or aliased series get the series name at the last point instead. D TS
- Palettes: Classic (6 colours, repeats) or Consistent (16 colours, the same tag value keeps its colour across widgets). D TS
- Y axis: linear / log / pow / sqrt; always includes zero by default; min and max Auto; can clip outliers. Log returns an empty graph for mixed-sign data. D TS
- Legend: Automatic (default), Compact, Expanded (value, avg, sum, min, max), None. Sorting by tags or values orders the legend and the stack. D TS
- Markers: line or y range, severity error / warning / ok / info, solid / bold / dashed, label at the bottom left. D TS
- Event overlays: any event query drawn over the series. A separate "Show Overlays" switch adds a change timeline plus overlays; clicking one opens details. D TS, https://docs.datadoghq.com/dashboards/change_overlays/
- Dual y axis: any number of queries per side. D TS
- Compare tab in full screen: Current and Previous graphs. Offset = Period / Day / Week / Month / Custom. "Overlay" puts both on one graph, "Grid" returns to side by side. D TS
- Compare functions: hour_before, calendar_shift (-1d, -7d, -4w, -1mo; day_before is deprecated), timeshift in seconds. The docs show hour_before dotted and day_before lighter and thinner. D https://docs.datadoghq.com/dashboards/functions/timeshift/
- Anomalies: a gray band; bounds behave like standard deviations, 2 or 3 covers most normal points. Algorithms:
  - basic: lagging rolling quantile, no seasonality
  - agile: SARIMA-like, follows level shifts
  - robust: seasonal decomposition, stable through long anomalies
  - D https://docs.datadoghq.com/dashboards/functions/algorithms/ and https://docs.datadoghq.com/monitors/types/anomaly/
- Anomaly history needed: 3x the season (hourly 3h, daily 3d, weekly 3w), up to 6 weeks used. Direction is above, below or both (default). D anomaly monitor page
- Forecast: linear or seasonal, deviations 1 or 2. D algorithms page
- Query value: avg / min / sum / max / last (percentiles where supported); autoformat units; background timeseries = Min to Max, Line (includes 0) or Bars. Conditional rules use the raw unit, not the displayed one. D QV
- Change indicator: Relative / Absolute / Both / Off. Colour: Increases as better / Decreases as better / Neutral. Compared to Previous Period, Day / Week / Month, or Custom. Sits below the number. D QV
- Top list: Stacked by default, or Flat. Absolute, or Relative (% of total, count data only). Conditional formatting on entries. D TL
- Split graph: one graph per tag value, highest averages by default. 4 sizes, "Uniform Y-Axes" toggle. Picking values by hand switches it from dynamic to static. Opened from the widget menu, full screen or the editor. D SG
- Clicking a series opens a menu: related hosts, traces, logs and custom context links; for grouped queries the link carries the clicked series' tags. D https://docs.datadoghq.com/dashboards/guide/context-links/
- Full screen: quick functions, y scale, save, save as new, Compare Time, Split Graph, Correlations. D TS, SG, correlations page
- Refresh by window: up to 10m 10s; 30m to 1h 20s; 3 to 4h 1m; 1d 3m; 2d 10m; 1w 1h. Auto-refresh can be paused by default. D https://docs.datadoghq.com/dashboards/ and https://docs.datadoghq.com/dashboards/configure/
- URL state: from_ts, to_ts, live=true keeps the range relative. D https://docs.datadoghq.com/dashboards/guide/custom_time_frames/

## Grafana

Source base: https://github.com/grafana/grafana/blob/main/

### Hover and crosshair

- Three modes: Default (off), Shared crosshair, Shared tooltip. D https://grafana.com/docs/grafana/latest/dashboards/build-dashboards/modify-dashboard-settings/ . Schema default 'Off'. S public/app/features/dashboard-scene/v2schema/dashboardV2Schema.ts
- Crosshair is 1px dashed, vertical and horizontal, rgb(96,125,139). M https://play.grafana.org/d/000000016/time-series-graphs . Main now uses text.secondary with a contrast test. S packages/grafana-ui/src/themes/GlobalStyles/uPlot.ts
- With sync on, all 3 heatmap panels showed the crosshair at the same time fraction (126/252, 133/266, 131/261px). With it off, the other 10 plots stayed hidden. M https://play.grafana.org/d/heatmap-calculate-log/grafana-heatmaps
- Hover points are hidden on synced panels; only the active one shows them (.shared-crosshair:not(.plot-active)). S uPlot.ts
- Hover point: 10x10px with a 2px border of the series colour at 50%. M time-series-graphs. Source: size = point size x2, border = size/4. S packages/grafana-ui/src/components/uPlot/config/UPlotConfigBuilder.ts
- Series focus proximity: 30px in the builder default. S UPlotConfigBuilder.ts

### Tooltip

- 12px text, 1px border rgb(32,36,41), background rgb(25,29,34), radius 12px, shadow 0 4px 8px at 75%, padding 8px for header and body, header weight 500 tabular. Two series measured 174x89px. M time-series-graphs
- Rows: 14x4px pill swatch, label left, value right (500, tabular-nums), 21px pitch; the closest series' label is 600 and white. M time-series-graphs
- Sits 10px from the cursor and flips sides at the edges with no transition; hiding is deferred 100ms to avoid flicker over small gaps. S packages/grafana-ui/src/components/uPlot/plugins/TooltipPlugin2.tsx
- Click pins it: pointer events on, a close button and actions appear; Esc closes. M time-series-graphs. New data also dismisses a pinned tooltip. S TooltipPlugin2.tsx

### Zoom

- Drag x zooms time, cursor zoom-in, minimum 5px. Shift-drag zooms y only. Ctrl/Cmd-drag selects a range for an action (such as annotate) instead of zooming. S TooltipPlugin2.tsx
- Drag was 03:57:43 to 04:09:45 and went into the URL as absolute from/to. Double-click then gave 03:51:42 to 04:15:46, exactly 2x around the centre. M time-series-graphs
- Double-click resets a y zoom first; only with no y zoom does it widen time. S TooltipPlugin2.tsx
- Dragging the x axis pans by the dragged distance. D https://grafana.com/docs/grafana/latest/panels-visualizations/visualizations/time-series/
- Selection box: 1px inset outline rgb(146,153,162) over a faint fill. M time-series-graphs. Main fills text.primary at 20% and lets the outline carry the contrast. S uPlot.ts

### Keyboard

- Plot is focusable; focus puts the cursor in the middle. Arrows move at 0.1px per ms (100px/s), Shift doubles it, hold Space and move to select, release to zoom, Tab hides the cursor. Moves by pixel, not by data point. S packages/grafana-ui/src/components/uPlot/plugins/KeyboardPlugin.tsx

### Legend

- Click isolates, clicking the isolated one again restores all. Ctrl, Cmd or Shift click adds or removes one. S packages/grafana-ui/src/components/VizLegend/utils.ts, D https://grafana.com/docs/grafana/latest/panels-visualizations/configure-legend/
- Isolate and Ctrl-add confirmed: the hidden label goes from rgb(201,206,212) to rgb(126,133,143) and aria-pressed flips to false. Font 12px / 18.9px. M time-series-graphs
- Axes rescale after isolating: B-series hidden moved the y range to 40 to 52.5. M screenshot grafana-ts-drag.png

### Defaults

- Time series: line width 1, fill 0, linear interpolation, no gradient, bar width factor 0.6, point size 5, stacking none, grid on, axis border off. S public/app/plugins/panel/timeseries/config.ts
- Thresholds: lines, dashed lines, filled regions, or both. D https://grafana.com/docs/grafana/latest/panels-visualizations/configure-thresholds/ . Drawn 2px, 70% opacity unless the colour sets alpha. S packages/grafana-ui/src/components/uPlot/config/UPlotThresholds.ts
- Stat: sparkline line 1px, fill = value colour at 20%. Chart shows only above 50px tall when wide (ratio over 2.5), above 100px when stacked. S packages/grafana-ui/src/components/BigValue/BigValueLayout.tsx
- Sparkline: minimum drag 5px, highlighted point 6px, needs at least 2 values. S packages/grafana-ui/src/components/Sparkline/utils.ts
- Heatmap: cell gap 1, scheme Oranges, 64 steps, exponent 0.5, yHistogram off, tooltip single, exemplars rgba(255,0,255,.7). S public/app/plugins/panel/heatmap/panelcfg.gen.ts
- Heatmap tooltip histogram, when on: 264x64px. S public/app/plugins/panel/heatmap/HeatmapTooltip.tsx
- Heatmap hover cell: 1px border rgba(128,128,128,.5), fill white at 30%. M grafana-heatmaps
- Exemplars: a highlighted star; hover shows the trace ID and a query link. D https://grafana.com/docs/grafana/latest/fundamentals/exemplars/
- Refresh choices: 5s 10s 30s 1m 5m 15m 30m 1h 2h 1d. S packages/grafana-ui/src/components/RefreshPicker/RefreshPicker.tsx
- "Refresh live dashboards" keeps panels updating when the range includes now. D modify-dashboard-settings page

## Honeycomb

BU = https://docs.honeycomb.io/investigate/analyze/identify-outliers

- Flow: draw a box on the heatmap, a menu appears, choose "BubbleUp Outliers", small charts open below. Selecting does not zoom straight away. D BU
- Selection is yellow (right bar), baseline is blue (left bar). Baseline = everything outside the box. D BU
- One chart per field, split into Dimensions (categorical) and Measures (numeric). Max 75 values per chart, bar height = frequency, two donuts show how often the field is present. D BU
- Clicking a bar offers: group by field, show only where, show only where not, copy field name; for measures, less than / greater than. D BU
- Works from lines and table rows too: "Compare <value> to all other events". Results are permalinked and filterable by field name. D BU
- Heatmap colour: pale teal (few) to dark blue (many). Hover shows the bucket, its value range and count. The summary row is a histogram. D https://docs.honeycomb.io/investigate/analyze/visualize-events
- Compare: "Compare to previous time period" lives in the time picker. D https://docs.honeycomb.io/investigate/query/build . Overlay draws current solid, comparison dotted; line and stat only, other charts fall back to side by side. D https://changelog.honeycomb.io/new-feature-time-range-comparison-overlay-322453
- Markers: hover shows a solid vertical line plus name, description, URL; "Persist" pins it. `o` toggles graph hovers. Empty buckets fill with zero by default, or are interpolated ("Omit"). D https://docs.honeycomb.io/investigate/query/customize-results

## PostHog

Charts are now their own package, packages/quill/packages/charts (QC). Base https://github.com/PostHog/posthog/blob/master/

- Breakdown: 25 values (countries 300, values cut at 400 chars). S posthog/hogql/constants.py . "Load more breakdown values" button, up to 3 breakdowns. D https://posthog.com/docs/product-analytics/trends/breakdowns
- Remainder label: "Other (i.e. all remaining values)". S frontend/src/scenes/insights/utils.tsx
- Previous period: same colour at 50% opacity, legend tag "Previous", and it shares its colour with the current pair. S QC/src/utils/comparison-dimming.ts, QC/src/core/types.ts, frontend/src/scenes/insights/utils.tsx
- Incomplete last period: dashed from that index (10px dash, 8px visible gap), current period only. S QC/src/core/canvas-renderer.ts, products/product_analytics/frontend/insights/trends/TrendsLineChart/trendsChartTransforms.ts
- Legend: click isolates, click again restores all, Cmd/Ctrl/Shift click toggles one; hidden series leave draw, scale and tooltip, and the axes rescale. S QC/src/core/types.ts
- Hover sync: opt-in provider. Others draw a bare crosshair with no points; tooltip only on the hovered chart unless `showWhenSynced`. Matches the exact label, else the time bucket containing it, else nothing. A pinned chart keeps the crosshair when a newer hover ends. S QC/src/core/hover-sync.tsx, QC/src/core/Chart.tsx
- Line width 2px, bar radius 4px, isolated point radius 3px. S QC/src/core/canvas-renderer.ts . Hover animation constant 150ms. S QC/src/core/Chart.tsx
- Ink: grid 6%, crosshair 22%, axis line 35% of foreground; dash 3,3. S QC/src/core/theme.ts
- Tooltip: max 20rem, padding 6x8px, 12px / 1.4, radius 6px, shadow 0 4px 16px at 40%, 8px round swatch. S QC/src/overlays/TooltipSurface.tsx
- Dragging inside a single bucket counts as a zoom only from 8px. S QC/src/core/interaction.ts
- Sparkline: default height 120, fill 35% gradient, linear curve, no grid or axes, 6px top and bottom margin for the hover ring, bar radius 2, full-band hit area, tooltip off, valueDomain pins a column to one scale. S QC/src/charts/Sparkline/Sparkline.tsx
- MetricCard: hovering the sparkline swaps the headline and subtitle, optionally the pill to change from the previous point; goodDirection up / down. Number animates 120ms after a 60ms hover-intent delay; leaving drops straight back. S QC/src/components/MetricCard/MetricCard.tsx
- Trends: default 7 days; 7 or 28 day smoothing on daily data. D https://posthog.com/docs/product-analytics/trends/overview . Compare in a table adds a column beside the current values. D https://posthog.com/docs/product-analytics/trends/charts

## Axiom

- Threshold: one dashed line per chart, red by default, optional Above / Below shading of the crossing intervals. The y axis extends to show the line. Tooltip gets a Threshold row. Stacked charts test the total. The incomplete newest interval and comparison series are never shaded. D https://axiom.co/docs/dashboard-elements/time-series
- Warns that a count or sum threshold only fits one bin size when bins are automatic. D same page
- Heatmap: Blue by default, gradients or 10 single colours, "Highlight" high or low values, row labels only when all fit, legend sorts by total descending and sorting is personal to the viewer. D https://axiom.co/docs/dashboard-elements/heatmap
- URL state: t_qr=24h, t_ts / t_te, t_against=-1d for compare. D https://axiom.co/docs/dashboards/configure

## Vercel

- Query picks line, volume, table (needs group by) or big number with a time series (needs no group by). Graph updates as filters change; saves to a notebook; exports CSV or JSON. D https://vercel.com/docs/query
- Web Analytics: clicking any row in a panel filters every panel, and filters stack. D https://vercel.com/docs/analytics/filtering

## Linear Insights

All D https://linear.app/docs/insights unless noted

- Chart and table are one: hovering a bar highlights the table row, hovering a row highlights the chart, clicking either filters the issue list.
- Measure / Slice / Segment, where colour is only for Segment. The measure picks the chart (counts are bars, durations are scatter).
- Scatter hover shows 25 / 50 / 75 / 95% lines; clicking a percentile zooms the y axis.
- Opens with Cmd/Ctrl Shift I, plus an expand button for full screen.
- Dashboards: clicking a slice or metric opens the filtered issues. D https://linear.app/docs/dashboards

## Apple

- Stocks on iPhone: one finger held = value at a time; two fingers = difference over time; range options at the top of the chart. D https://support.apple.com/guide/iphone/check-stocks-iph1ac0b1bc/ios
- Stocks on Mac: moving the pointer updates date and price above the chart (time too on 1D and 1W). Click-drag either way highlights the range in a darker colour and shows start, end, price change and % change above the chart, only until release. The range picked carries over to every symbol. D https://support.apple.com/guide/stocks/change-the-chart-display-stc4cfc704df/mac
- Swift Charts selection: hover on macOS for a value; range is a two-finger tap on iOS, drag on macOS. D https://developer.apple.com/videos/play/wwdc2023/10037/ (4:22)
- Selection look: a vertical rule drawn behind the lines with a popover on top. Overflow: x fits to the chart, y is disabled so it sits just above the plot. D same session
- Scrolling: visible domain of 30 days, snaps to the start of a day, the summary total follows the visible window. D same session (7:49)
- HIG: don't require interaction to reveal critical information; make the whole plot the hit target; scrub to reveal values; animate mark and axis changes but also announce them another way; bars start at zero; keep one chart style for related charts. D https://developer.apple.com/design/human-interface-guidelines/charts and https://developer.apple.com/design/human-interface-guidelines/charting-data
- Accessibility: full-height touch targets, every touch interaction also on keyboard, labels read "June 1, 36 pancakes" (no axis names, no abbreviations), an audio graph or text summary. D https://developer.apple.com/videos/play/wwdc2022/110340/
- Small charts are static previews with no grid, labels or interaction, and one label for the whole button; tapping opens the full chart. Tappable summary rows under a big chart change what it shows. D https://developer.apple.com/videos/play/wwdc2022/110342/

## Where they agree, where they split

- Agree: linked crosshair is a line everywhere, detail only where the pointer is; legend click isolates and modifier-click toggles (Grafana, PostHog); incomplete interval marked (Datadog, PostHog, Axiom); drag along x is a range.
- Split on drag: Grafana zooms, Apple measures, Honeycomb asks. Monitoring wants zoom, reading wants measure.
- Split on compare: dotted (Datadog example, Honeycomb) or 50% opacity (PostHog). PostHog already spends dashes on "incomplete", so opacity avoids a clash.
- Split on readout: tooltip at the cursor (Grafana, PostHog tooltips) or value above the chart (Apple, PostHog MetricCard). One series suits the header, several suit the tooltip.

## Couldn't check

- Datadog live app (login). Legend click, alt-click and Cmd-click, tooltip layout, exact colours, drag and double-click zoom, and shortcuts are not in the pages read. Don't claim parity on these.
- Datadog split graph maximum count: the page says there is a limit but the text read gives no number.
- Datadog "Open in Metrics Explorer": not confirmed.
- Grafana heatmap tooltip layout: its element was not captured by the selector. yHistogram was read in source only.
- Grafana play may run a different build from main: selection fill and crosshair colour differ between the two.
- Honeycomb, Axiom, Vercel, Linear and PostHog live UIs: docs or source only. Honeycomb's docs palette may predate its UI refresh.
- PostHog: whether hidden legend series persist with a saved insight.
- Apple: motion timing, haptics and exact styling (no device). Health and Activity scrubbing is not described in the Health guide page read. AnnotationOverflowResolution comes from the WWDC session plus the API index.
- Vercel Observability chart hover and zoom: not documented on the pages read.

# Libraries

## Local bench (measured)

Machine: 8 cores, headless chromium, **software raster** (no GPU), each repaint forced to finish with `getImageData`. Treat absolutes as pessimistic; the ratios are the finding. uPlot npm 1.6.32, 900x300 CSS px at DPR 2, 1.5px lines. Random-walk data. Median / p95 ms.

| Points x series | Create        | Full redraw   | Hover, no dimming | Hover, with focus dimming |
| --------------- | ------------- | ------------- | ----------------- | ------------------------- |
| 1k x 20         | 31.7 / 48.4   | 25.8 / 26.9   | 0 / 0.1           | 29.4 / 36.9               |
| 10k x 20        | 135.8 / 148.3 | 110.6 / 168.7 | 0.1 / 0.2         | 109.1 / 145.1             |
| 10k x 50        | 179.6 / 216.8 | 182 / 205.3   | 0.1 / 0.2         | 154.2 / 212.2             |
| 50k x 20        | 176.1 / 192.2 | 192.7 / 244.7 | 0 / 0.1           | 149.1 / 200.4             |

- Hover script cost is about 0.1ms at any size when only overlays move; uPlot's focus dimming repaints everything.
- Copying a cached 1800x600 layer: 0.7 / 0.9ms. So precompute a "dimmed" bitmap once, then draw it plus the one focused series.
- Reduction in plain JS, 20 series x 10k: LTTB to 900 = 2.3ms; min/max to 1800 = 2.4ms; MinMaxLTTB (ratio 4) = 5.6ms. One series x 200k: LTTB 1.7ms, MinMaxLTTB 2ms. MinMaxLTTB brought no gain in unoptimised JS at this scale.
- LTTB plus building `Path2D` for 20 x 10k: 4.7ms.
- Stroke cost follows output points: 20 lines at 4 device px width took 99 / 130 / 161 / 268ms for 450 / 900 / 1800 / 3600 points each.
- Heatmap on 1800x600: `fillRect` per cell 17.4ms (200x40) and 166.5ms (900x100); `ImageData` scaled up with smoothing off 2ms and 3.1ms.

## uPlot (source, commit 817eba3)

- Decimates when points >= 4 x plot width in device px: `decimate = span >= xDim * 4`. The same rule is in 1.6.32. https://github.com/leeoniya/uPlot/blob/master/src/paths/linear.js
- Each pixel column draws entry, min, max, exit values, skipping duplicates, so at most 4 points per column and spikes survive. Same URL.
- Gaps: `null` breaks the line, `undefined` is an alignment hole that doesn't. `spanGaps` turns breaks off. Same URL.
- Points show only when they fit: count <= width / (`points.space` x DPR); dot diameter = `3 + 2 x stroke width`. https://github.com/leeoniya/uPlot/blob/master/src/opts.js
- DPR: canvas sized `round(css x DPR)`; plot box snapped to 0.5 device px; a `matchMedia` resolution query (+/-0.001dppx) fires `dppxchange` when the window changes monitor. https://github.com/leeoniya/uPlot/blob/master/src/dom.js and https://github.com/leeoniya/uPlot/blob/master/src/uPlot.js
- Redraws and hooks are batched with `queueMicrotask`. src/uPlot.js, as above.
- Crosshair: DOM elements, `1px dashed #607D8B`, `will-change: transform`; dots move with `translate(x,y)`. Selection fill `rgba(0,0,0,0.07)`. Hidden series legend opacity 0.3. https://github.com/leeoniya/uPlot/blob/master/src/uPlot.css
- `cursor.drag` defaults: `{setScale: null, x: true, y: false, dist: 0, uni: null}`. Drag commits past `dist`; with `uni`, an axis joins only once its travel exceeds `uni`, otherwise the larger direction wins. src/opts.js, src/uPlot.js
- Double-click calls `autoScaleX()`, clears the selection and publishes to synced charts. src/uPlot.js
- `cursor.focus.prox` default -1 (off); `hover.prox` null (no limit); `hover.skip` `[undefined]`, so nulls can be hovered unless you add them. src/opts.js
- Sync: `uPlot.sync(key)` returns `{plots, sub, unsub, pub}`; `pub(type, self, x, y, w, h, i)` goes to every other plot in the group. Options `scales`, `match`, `filters`, `setSeries`. With a scale key it syncs by value, with null by relative position. https://github.com/leeoniya/uPlot/blob/master/src/sync.js , https://github.com/leeoniya/uPlot/blob/master/dist/uPlot.d.ts
- Time tick steps: 1/5/10/15/30 s and min; 1/2/3/4/6/8/12 h; 1-10 and 15 d; 1/2/3/4/6 months; then years. Coarser unit is added on a second line at rollover. Numeric steps 1, 2, 2.5, 5. X tick spacing 50px, tick 10px, gap 5px, 12px system-ui, grid `rgba(0,0,0,0.07)` 2px. src/opts.js
- Published bench (2023-03, v1.6.24, Ryzen 5850U, Chrome 113, DPR 1.5): 47.9KB, 34ms render, 21MB peak heap. Chart.js 4.2.1 254KB/38ms; ECharts 5.4.1 1000KB/55ms; Plotly 3600KB/310ms; ApexCharts 503KB/685ms. (documented) https://github.com/leeoniya/uPlot#performance
- README claims: 3,600 points at 60fps uses 10% CPU and 12.3MB; may struggle beyond 100k in-view points. (documented) https://github.com/leeoniya/uPlot
- Latency heatmap demo: about 35k raw samples as 10x1px rects at `rgba(255,0,0,.4)`; aggregated version uses y buckets of 5, 10px-wide cells, hue 180-360, **normalised per column** (`count / column max`). https://github.com/leeoniya/uPlot/blob/master/demos/latency-heatmap.html
- Sparkline demo: 150x30px, `pxAlign: false`, axes hidden, all uPlot DOM off. `pxAlign: false` matters because whole-pixel snapping makes small lines jagged (the reason is inference). https://github.com/leeoniya/uPlot/blob/master/demos/sparklines.html

## Downsampling (LTTB, MinMaxLTTB) and target counts

- LTTB: always keeps first and last, splits the rest into n-2 buckets, keeps the point with the largest triangle against the previous pick and the next bucket's average. Rated top on all three criteria in the thesis (Table 6.1). (documented) https://skemman.is/bitstream/1946/15343/3/SS_MSthesis.pdf (read through the web.archive.org copy)
- Author's plugin example uses `threshold: 1000`; 0 disables. (documented) https://github.com/sveinn-steinarsson/flot-downsample
- MinMaxLTTB: min/max preselects `r_ps x n_out` points, then LTTB. Tested ratios 2, 4, 6. Not worse than LTTB visually; rougher at low ratio, closer to LTTB as it rises. 10x faster single-threaded, 30x in parallel. (documented) https://arxiv.org/abs/2305.00332
- That speed comes from optimised native code on large arrays; tsdownsample's own bench runs from 10M points. (documented) https://arxiv.org/abs/2307.05389
- ECharts: samples only if count > 10 and `round(count / (axis px x DPR)) > 1`, so target is about 1 point per **device** px. Modes: average, sum, max, min, nearest, `minmax`, `lttb`. Default `none`. (source, bd49044) https://github.com/apache/echarts/blob/master/src/processor/dataSample.ts
- Grafana: max data points defaults to the panel's pixel width; the data source aggregates by average, max or other. It also sizes the streaming buffer. (documented) https://grafana.com/docs/grafana/latest/panels-visualizations/query-transform-data/
- Datadog: up to 1,500 points per series on line and bar graphs, 150 for Query Value; automatic rollup uses avg. (documented) https://docs.datadoghq.com/dashboards/functions/rollup/
- For us (inference): ask the server for about 1 point per CSS px, capped at 1,500, and return min/max with avg so spikes stay honest.

## evilcharts.com (adds to the earlier note)

Live values measured on the first demo of each docs page at 1280px, light theme, 598x268 chart. https://evilcharts.com/docs/recharts/line-chart/static , /area-chart/static , /bar-chart/static , /heatmap-chart/static

- Tooltip: padding 6px 10px, radius 8.4px, 12px/16px text, 6px gap, min-width 128px, 1px border at 50% alpha, shadow `0 20px 25px -5px` plus `0 8px 10px -6px`, both black 10%. Two series = 128x66px. (measured)
- Tooltip follows the cursor with `transform 200ms ease`. (measured)
- Lines are 0.8px, with a transparent 15px line on top as hit area. Cursor is a 0.8px `3 3` dashed line. Grid is 1px `3 3` at 50% border alpha (area and bar demos). Ticks 12px. (measured)
- Dots: r=6 outer, r=3.5 inner. (measured)
- Frosted tooltip variant: background 70% plus `backdrop-blur-sm`. Row marker 10x10px at 2px radius, or a 4px bar, or 1.5px dashed. Values are mono, medium, tabular. (source) https://evilcharts.com/llms-full.txt
- Selection dims other series to stroke 0.3, fill 0.1, dots 0.3; tooltip and legend rows also 30%; 200ms opacity. (source) same URL
- Intro: mask with `scaleX` 0 to 1, 1s, `cubic-bezier(0, .7, .5, 1)`. Its comment warns the animated SVG mask is heavier than a static chart. (source) same URL
- Bars: 0.5s grow, 0.05s stagger, radius 2 or 4. (source) same URL
- Loading: 1.5-2s loops. Heatmap skeleton sweeps cell alpha 0.07 to 0.22 across a band 22% of the width. (source) same URL
- Heatmap: gap 3px, radius 2px, minimum cell 4px, hover ring 1px, selected ring 1.5px, unselected cells 0.55; intro 0.32s per cell from scale 0.4, 14ms per column. (source) same URL
- An unfinished last segment ("buffer line") is dashed 4 on, 3 off. Good for the current incomplete bucket. (source) same URL

## Tremor Raw (source, commit ca4d588)

Files under https://github.com/tremorlabs/tremor/tree/main/src/components

- Area and line: 2px stroke, round join and cap, intro animation off, 320px tall. Fill gradient 0.3 at 5% to 0 at 95%. (AreaChart/AreaChart.tsx)
- Dimmed series: stroke 0.3, fill 0.1; legend item 0.4. Active dot r=5 with a background-coloured ring. Click hit line 12px. (same file)
- Tooltip: animation **100ms**, offset 20, **pinned to the top (`y: 0`)**, so it only moves sideways; solid 1px cursor `#d1d5db`; radius 6px; header 16px/8px padding with a bottom border; swatch 14x3px. (same file)
- Bar cursor is a filled band, `#d1d5db` at 15%. Bars have intro animation off. (BarChart/BarChart.tsx)
- Legend slider: hidden scrollbar, snap, 48px right padding for the arrows, pages by container width less the buttons, repeats every 300ms while held, left/right keys work. (AreaChart/AreaChart.tsx)
- SparkChart: 112x48px, 2px stroke, round caps, 1px margin on all sides, no animation, no dots. Gradient 0.4 to 0, solid 0.3. Area, line and bar, with stacked and percent for area and bar. It has **no size-based stroke rule, tooltip or accessibility label**. (SparkChart/SparkChart.tsx)
- BarList: 32px rows, 6px gap, label inside the bar at 8px, values in a right column, minimum bar 2% for non-zero values, sorted descending, 800ms width animation only if asked. (BarList/BarList.tsx)
- Tracker: 32px tall, blocks separated by 0.5px padding each side (1px from `sm`), block radius 1px, ends 4px, hover 50%, zero tooltip delay, 10px offset. (Tracker/Tracker.tsx)
- CategoryBar: 8px tall, 2px gaps, full radius; marker 4x16px with 2px background ring, 28px hit area, 300ms ease-in-out. Labels hide for segments under 10% and near either end. (CategoryBar/CategoryBar.tsx)

## Recharts (source, commit ec1ec99)

- Durations: Line and Area 1500ms, Bar 400ms, Tooltip 400ms, all `ease`. Active flag is `auto`. Too slow for a dashboard (inference). https://github.com/recharts/recharts/blob/main/src/cartesian/Line.tsx , Area.tsx, Bar.tsx, https://github.com/recharts/recharts/blob/main/src/component/Tooltip.tsx
- Tooltip offset 10, nulls filtered from rows. Same file.
- `syncMethod` defaults to `index`; `value` matches the label as a string; a function is allowed. Index is wrong when linked charts have different sampling, so use value. https://github.com/recharts/recharts/blob/main/src/synchronisation/useChartSynchronisation.tsx
- If the hovered label isn't in a linked chart, that chart hides its tooltip but must not publish "inactive" back, or it clears the whole group. Same file. Worth a test.
- Pointer events throttle to `raf` by default. https://github.com/recharts/recharts/blob/main/src/state/eventSettingsSlice.ts
- Brush: 40px tall, 5px handles, 1px gap. https://github.com/recharts/recharts/blob/main/src/cartesian/Brush.tsx
- Keyboard is only Left, Right and Enter. https://github.com/recharts/recharts/blob/main/src/state/keyboardEventsMiddleware.ts

## shadcn charts (source, commit 7d685c2)

- Tooltip: min-width 8rem, padding 10px/6px, 6px gap, 12px text, 50% border, `shadow-xl`. Swatch 10x10px at 2px radius. Values mono, medium, tabular. Legend: 16px between items, 6px inside, 8px swatch. https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/chart.tsx
- Demos: 250px tall (31 uses), `strokeWidth={2}` (14 of the 18 explicit ones), `tickMargin` 8 or 10, `minTickGap` 32, bar radius 4 on outer ends only, no vertical grid, no axis or tick lines. https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/charts
- Interactive area: gradient 0.8 at 5% to 0.1 at 95%, cursor off, curve `natural`. Don't copy the curve for metrics; it can overshoot real values (inference). Same folder, chart-area-interactive.tsx

## visx (source, commit 485c035)

- Tooltip offset 10/10. Flips only when the preferred side overflows **and** overflows more than the other side, which avoids flapping. Placed by `translate`. https://github.com/airbnb/visx/blob/master/packages/visx-tooltip/src/tooltips/TooltipWithBounds.tsx
- Threshold: draw the area between two lines twice, each clipped to above or below. Right model for compare-to-previous and over-limit shading. https://github.com/airbnb/visx/blob/master/packages/visx-threshold/src/Threshold.tsx
- Brush: 4px handles, selection fill 0.2, 1px stroke, 2px safe pixel. https://github.com/airbnb/visx/blob/master/packages/visx-brush/src/Brush.tsx
- XY nearest builds a voronoi inside the lookup call; avoid per move at our size (inference). https://github.com/airbnb/visx/blob/master/packages/visx-xychart/src/utils/findNearestDatumXY.ts
- HeatmapRect default gap 1px; one SVG element per cell. https://github.com/airbnb/visx/blob/master/packages/visx-heatmap/src/heatmaps/HeatmapRect.tsx

## ECharts motion (source, commit bd49044)

- Tooltip: moves over 0.4s, fades over 0.2s, `cubic-bezier(0.23,1,0.32,1)`; hide delay 100ms, show delay 0; radius 4. Axis pointer update 200ms `exponentialOut`. https://github.com/apache/echarts/blob/master/src/component/tooltip/TooltipModel.ts , https://github.com/apache/echarts/blob/master/src/component/tooltip/TooltipHTMLContent.ts
- Zoom updates throttle at 100ms when animated, 20ms when not. https://github.com/apache/echarts/blob/master/src/component/dataZoom/DataZoomModel.ts

## Grafana on uPlot (source, commit 135da22)

- Focus proximity 30px; hover dot = 2 x point size with border = size / 4. https://github.com/grafana/grafana/blob/main/packages/grafana-ui/src/components/uPlot/config/UPlotConfigBuilder.ts
- Zoom needs 5px of travel. Tooltip offset 10, flips with `translate(-100%)`. https://github.com/grafana/grafana/blob/main/packages/grafana-ui/src/components/uPlot/plugins/TooltipPlugin2.tsx
- Sparkline: highlighted point 6px, drag threshold 5px so a shaky click doesn't change the range. https://github.com/grafana/grafana/blob/main/packages/grafana-ui/src/components/Sparkline/utils.ts
- Heatmap: 64 colour steps, exponent 0.5 for the exponential scale, cell gap 1px, scheme `Oranges`, cells <= 1e-9 hidden. https://github.com/grafana/grafana/blob/main/public/app/plugins/panel/heatmap/panelcfg.gen.ts
- Draws one `Path2D` per colour, so fills = colours, not cells. Rounds cell edges only when gap >= 4. https://github.com/grafana/grafana/blob/main/public/app/plugins/panel/heatmap/utils.ts
- Ramps flip by theme (`Blues` in dark, `Viridis` in light) so low values sit near the background. https://github.com/grafana/grafana/blob/main/public/app/plugins/panel/heatmap/palettes.ts

## Sparklines

- Tufte: "small intense, simple, word-sized graphic with typographic resolution". Example ratios: financial 5:1, baseball season 20:1. Use the most vertical space a word allows, then set width so the line looks "lumpy", neither spiky nor flat. (documented) https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/
- Tufte ties the last point to its number with one shared colour, and shows the normal range as a grey band. Win/loss marks can carry a second fact, such as a short line for home games. (documented) same URL
- react-sparklines: 240x60 viewBox, margin 2, 1px stroke, fill 0.1, r=2 dots, last dot red or green by last change; reference line `2, 2` dashed at 0.75. `preserveAspectRatio="none"` stretches strokes; avoid. (source, a30c20e) https://github.com/borisyankov/react-sparklines/tree/master/src
- GitHub repo list: 120x25px SVG, one polyline used as a mask over a vertical 4-step gradient, so height also sets colour. (measured) https://github.com/orgs/sveltejs/repositories
- No source I read scales stroke by size. **Proposed, inference:** height < 20px: 1px stroke, last dot only; 20-32px: 1.5px, r=2; > 32px: 2px, r=2.5. Padding = max(stroke / 2, dot radius + ring), so nothing clips. Cap points at one per CSS px.
- **Win/loss proposal, inference:** equal-height bars up or down from a centre line, 1px or more gap, ties as a centre tick. Direction carries meaning, colour repeats it.

## Heatmaps

- GitHub calendar: 11x11px cells on a 15px step for the first two measured, radius 2px. Light ramp `#EFF2F5 #ACEEBB #4AC26B #2DA44E #116329`. Cells are `td role=gridcell`; the label reads "No contributions on December 28th." (measured) https://github.com/Rich-Harris
- For us (inference): few cells: rects with a 1-3px gap and 2px radius. Dense: `ImageData` through a 64-step lookup, scaled with smoothing off. Hover ring stays an overlay.
- Per-column normalising shows shape but hides volume; use one global scale by default and offer per-column (inference).

## Accessibility

- Highcharts keys: Left/Right between points, Up/Down between series, Home/End, Enter/Space to act. Order: series, zoom, range selector, navigator, legend, menu. Focus ring 2px, radius 3, margin 2. (source, ccee2b2) https://github.com/highcharts/highcharts/blob/master/ts/Accessibility/Components/SeriesComponent/SeriesKeyboardNavigation.ts , https://github.com/highcharts/highcharts/blob/master/ts/Accessibility/Options/A11yDefaults.ts
- It stops describing each point at 200 points per series. Live data announcements are at least 5000ms apart; the live region clears after 3000ms. (source) A11yDefaults.ts above, https://github.com/highcharts/highcharts/blob/master/ts/Accessibility/Utils/Announcer.ts
- Copy: "Line chart with {numSeries} lines.", "View as data table, {chartTitle}". (source) https://github.com/highcharts/highcharts/blob/master/ts/Accessibility/Options/LangDefaults.ts
- WAI-ARIA slider: arrows one step, Home/End to the ends, Page Up/Down a larger step (optional), `aria-valuetext` for readable values. Fits the scrubber. (documented) https://www.w3.org/WAI/ARIA/apg/patterns/slider/
- `graphics-document` is the root role for a chart, `graphics-object` a part, `graphics-symbol` an atomic mark. (documented) https://www.w3.org/TR/graphics-aria-1.0/
- Olli: a tree with Up/Down for level, Left/Right for siblings, Home/End, Enter down, Escape up. More than a dashboard needs, but the overview, series, point order is right. (source, 1311de5) https://github.com/umwelt-data/olli/blob/main/packages/olli-render-solid/src/keybindings.ts
- Chartability: 50 heuristics, 14 critical, including low contrast (88% of audits fail it), text under 12px, mouse-only input, no interaction cues, no title or summary, no table, tedious navigation. (documented) https://github.com/Chartability/POUR-CAF
- For us (inference): the plot is one tab stop with slider behaviour; valuetext = "14:05, p95 212 ms, 18% above previous"; a table toggle; no per-point DOM.

## Colour

Contrast is calculated by me from the hex values (white / `#1c1c1e`); WCAG wants 3:1 for graphics.

- Paul Tol Bright, stated colour-blind safe: `#4477AA` 4.7/3.6, `#EE6677` 3.1/5.5, `#228833` 4.5/3.8, `#CCBB44` 1.9/8.7, `#66CCEE` 1.8/9.3, `#AA3377` 6.1/2.8. (documented) https://sronpersonalpages.nl/~pault/
- Tol Vibrant: `#EE7733` 2.9/5.9, `#0077BB` 4.8/3.5, `#33BBEE` 2.2/7.7, `#EE3377` 3.9/4.4, `#CC3311` 5.2/3.3, `#009988` 3.6/4.8. (documented) same URL
- Observable 10: `#4269d0 #efb118 #ff725c #6cc5b0 #3ca951 #ff8ab7 #a463f2 #97bbf5 #9c6b4e #9498a0`; five of the first nine are under 3:1 on white. (source) https://github.com/d3/d3-scale-chromatic/blob/main/src/categorical/observable10.js
- None of the three clears 3:1 on every colour in both themes, so keep separate light and dark values per series, as evilcharts does.
- Sequential, light to dark: d3 Blues `#f7fbff #deebf7 #c6dbef #9ecae1 #6baed6 #4292c6 #2171b5 #08519c #08306b`; reverse it in dark. Viridis is the multi-hue option. (source) https://github.com/d3/d3-scale-chromatic/blob/main/src/sequential-single/Blues.js
- With 20-50 series hue can't identify a line (inference): about 6-8 hues, then grey for the rest, with hover to highlight and a ranked legend.

## Couldn't check

- GPU raster timing: the bench had no GPU. Rerun on a real laptop before setting a frame budget.
- Range morph: none of these sources gave a line morph between ranges at 10k points. Needs a prototype.
- Apple Stocks and Health: not opened here; no claims made about them.
- Live screen-reader behaviour of Highcharts and Olli: source only.
- evilcharts dark theme, touch and loading states: the loading values come from source, not from watching them.
- Okabe-Ito hex values: not confirmed from a page, so left out.
- Whether the palettes stay distinct at 1-2px line width under colour blindness: not simulated.
