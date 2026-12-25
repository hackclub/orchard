# EvilCharts

Read 2026-12-25.

Open-source chart components for shadcn, built on Recharts and ECharts.

## Chart craft

- One config per series holds its label, icon and colors, with separate light and dark values, and every chart part reads it. ([Chart config](https://evilcharts.com/docs/chart-config.md))
- A chart is assembled from parts (grid, axes, legend, tooltip, dots), so a small one leaves parts out. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- A series can be selected from its shape or its legend entry, and selection is reported to the page. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static), [Legend](https://evilcharts.com/docs/recharts/ui/legend.md))
- Axis labels are shortened by a formatter: three-letter months stay readable at small widths. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- The range brush sits under the plot as a small copy of the same chart. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- Series can differ by stroke and fill pattern, not only by color. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- Tooltip rows mark their series with a dot by default, or a solid or dashed line. ([Tooltip](https://evilcharts.com/docs/recharts/ui/tooltip))

## Motion and loading

- Loading is a mode of the chart: an animated, chart-shaped skeleton with its own point count (14 by default) and curve. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- The intro is a 1 s wipe from the left; it can run another way or be off, and reduced motion forces it off. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static), [Full docs text](https://evilcharts.com/llms-full.txt))
- Opacity changes, such as fading unselected series, take 200 ms. ([Full docs text](https://evilcharts.com/llms-full.txt))

## Docs presentation

- A finished chart comes right after the title, before any install text. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- Each example is a framed card with a name and Code and Preview tabs; the name is the prop value it shows. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- Sections run install, usage, interaction, loading, examples, then API, mirrored in a nested on-this-page rail. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- Props are grouped by chart part, with required ones marked. ([Area chart](https://evilcharts.com/docs/recharts/area-chart/static))
- Tooltip demos open on a chosen point at rest, so the part is visible without hovering. ([Tooltip](https://evilcharts.com/docs/recharts/ui/tooltip))

## What we take

- One config per series shared by plot, legend and tooltip, with light and dark colors.
- A loading state shaped like the chart, built into the component.
- Hover-only parts shown open in docs.
- Intro motion that can be turned off, and always is under reduced motion; 1 s is too long for a dashboard.
