# Design systems and composition

Decision: how an orchard screen is laid out, how dense it is, and when a number becomes a shape.

Read and measured on 2026-12-30 and 31. This is research: no component changed. Chart behaviour is in [metrics.md](metrics.md) and motion is in [physical-motion.md](physical-motion.md).

## Recommendation in short

Orchard's parts are fine. Its screens lack an order: headers take the first third, equal cards compete, and values sit there without a scale. The screens that people find calm and dense do the same few things, and so should we.

1. **One grid.** 12 columns with 16 between them, and five allowed splits. Today the side column starts at three different places.
2. **Data starts within 160 px of the top.** The title is a plain row, not a card. App, Observe starts at 318 today.
3. **One thing leads.** One hero value at 32 px or one main list. Everything else is 20 px or less.
4. **Rows for collections, cards for units.** 40 px rows, or 32 in a compact mode.
5. **A number gets a scale.** A limit makes it a meter, time makes it a line, three of a kind make it bars, and past states make it a strip.
6. **Colour means something is wrong or changing.** Healthy things stay quiet, and a healthy screen has less than 2% of its pixels coloured.

The full rules are [C-1 to C-12](#rules), the sizes are [below them](#sizes), and [five patterns](#patterns) show them drawn. [Which screens break this](#which-screens-break-this) goes through ours.

## Systems studied

### How this was measured

- **M** is measured in a browser at 1440 by 900 or read in source. **D** is documented by the maker. **P** is read off an official picture, about ±2 px unless stated.
- **Coloured** is the share of pixels whose highest and lowest colour channels differ by 48 or more.
- We signed in to nothing. Linear, Vercel and Stripe are measured from the product mocks and pictures they publish, and Railway, Render, Fly.io and Coolify from official pictures or source. The real apps may differ.
- Rows are full rows visible in 900 px, page header included. "Demo" means that the example has too few rows to fill a screen.

### Web systems

| System                                                                                                                  | Row height                        | Rows seen   | Text: base, second, metric   | Card padding, gap  | Coloured   |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ----------- | ---------------------------- | ------------------ | ---------- |
| [Linear](https://linear.app/docs/conceptual-model), mock and picture                                                    | 28 sidebar M, about 48 issues P   | about 15 P  | 13/16, 12, not found M       | not found, 8 M     | 0.08–0.75% |
| [Vercel Geist](https://vercel.com/geist/table), mock                                                                    | 40 table, 30 routes, 28 logs M    | demo        | 14/20, 12–13/16, not found M | 16, 24 M           | 0.09–4.0%  |
| [Stripe](https://stripe.com/), mock drawn small                                                                         | 29–32 M                           | 10 M        | 10, 9, not found M           | 20, 10 M           | 0.7–1.7%   |
| [Radix Themes](https://www.radix-ui.com/themes/docs/components/table)                                                   | 36, 44, 48 M                      | demo        | 14/20, 12/16, not found M    | 12, 16 or 24; 24 M | 0.9%       |
| [shadcn/ui dashboard-01](https://ui.shadcn.com/view/new-york-v4/dashboard-01)                                           | 53 M                              | 1 M         | 14/20, 12/16, 30/36 M        | 24, 16–24 M        | 0%         |
| [GitHub Primer](https://github.com/facebook/react/issues), live                                                         | 65 issues, 38 compact, 41 files M | 7, 14, 13 M | 14/21, 12/18, 16 M           | 16, 16–24 M        | 0.35–0.73% |
| [IBM Carbon](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications)              | 24, 32, 40, 48, 64 D              | demo        | 14/18, 12/16, not found M    | 16 in cells, 0 M   | 0–0.7%     |
| [Atlassian](https://jira.atlassian.com/issues/?jql=project%20%3D%20JRACLOUD), Jira Data Center live                     | 51, 71 or 91 M                    | 11 M        | 14/20, 11–12 M, 16–28 D      | not found, 16 D    | 8.0–9.1%   |
| [Shopify Polaris](https://shopify.dev/docs/api/app-home/latest/web-components/layout-and-structure/table), our own rows | 33 React, 37 web components M     | 20, 18 M    | 13/20, 12/16, 20/24 M        | 16, 16 M           | 0–1.4%     |
| [Material 3](https://material.angular.dev/components/table/examples), Angular Material                                  | 52 M; lists 56, 72, 88 D          | 10 M        | 14/20 M, 12/16 D, not found  | 16 in cells M      | 0.6%       |
| [Fluent 2](https://fluent2.microsoft.design/layout)                                                                     | 24, 35, 45 M                      | demo        | 14/20, 12/16, not found M    | 8 in cells M       | 0%         |
| [Grafana](https://play.grafana.org/d/efa86fd1d0c121a26444b636a3f509a8/), live                                           | 36 table, 24 legend M             | 5 M         | 14/22, 12/19, 40/48 M        | not found, 8 M     | 2.2–18%    |
| [Datadog](https://www.datadoghq.com/product/platform/dashboards/), picture                                              | about 19 bar list P               | 15 P        | not found                    | not found          | 28% P      |

What makes each pleasant or tiring. These are our judgements, each resting on something measured:

- **Linear**: the title is the only bright thing in a row, at a contrast of 17.9 against 5.9 for the rest. The eye runs down one column. Priority and status are small shapes in fixed places. No cards at all.
- **Vercel**: [web analytics](https://vercel.com/docs/analytics) shows 27 values at once, each over a pale grey bar as long as the value, with 0.08% of the pixels coloured. This is the clearest answer to "not just a bunch of numbers". Its [status page](https://www.vercel-status.com/) says 90 days in one strip per service.
- **Stripe**: [payment analytics](https://docs.stripe.com/payments/analytics) has three tiles and one large chart. Choosing a tile chooses what the chart draws, so the numbers explain the picture instead of competing with it.
- **Radix**: clear order between label and value, and a single `scaling` setting for density. Its large card, 24 of padding and 44 rows, suits settings more than monitoring.
- **shadcn/ui**: four identical 262 by 204 tiles, then a chart. The first 700 px hold four values and one chart, nothing leads, and one table row fits. It's tidy and it's the layout that people now recognise as a template.
- **GitHub**: open lists in one bordered container. A file list with 60 numbers has 0.71% of its pixels coloured. One button takes issues from 65 px rows to 38 and doubles what fits. [Pulse](https://github.com/facebook/react/pulse) draws merged against open as a split bar and puts the counts below.
- **Carbon**: text stays 14 at every row height and only the padding changes. Its [dashboard guide](https://www.carbondesignsystem.com/building-blocks/data-visualization/dashboards) says to limit the number of metrics and to give the most important data the largest area. Very legible, with nothing to look at first.
- **Atlassian**: key and summary are link blue in every row, so the loudest thing is also the most repeated. Wrapped summaries give rows of 51, 71 and 91, which breaks the rhythm.
- **Polaris**: the densest default here. 33 px rows with 13 px text stay comfortable because the line height is 20 and only one column is bold.
- **Material**: 52 px rows show 10 where Polaris shows 20. [Density](https://m3.material.io/foundations/layout/grids-spacing/density) is a scale that takes 4 off the height per step.
- **Fluent**: avatars and presence dots give each row a shape, so four text columns don't read as a spreadsheet.
- **Grafana**: the [SLO board](https://play.grafana.org/d/slo-dashboard-overview/) works, since one row answers one question with a number and its line. The [system overview](https://play.grafana.org/d/cd426304-be2c-4211-b1e5-fdf30c56af39/) doesn't: 10.5% of the screen is green that means "fine".
- **Datadog**: the bar list and the [host map](https://docs.datadoghq.com/infrastructure/hostmap/), one hexagon per machine, are excellent shapes. Three filled red and amber blocks side by side leave nothing first.

### Apple and desktop apps

| Product, screen                                                                                   | Rows                    | Text                          | What it does well                                                                                    |
| ------------------------------------------------------------------------------------------------- | ----------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Activity Monitor](https://support.apple.com/guide/activity-monitor/welcome/mac)                  | 22.5 pt P               | 13 D                          | About 22 numbers that stay readable: right-aligned, sorted, one hue, with the total as a chart below |
| [Stocks on Mac](https://support.apple.com/guide/stocks/welcome/mac)                               | scale unknown           | title 2.5 times the figures P | One chart takes 40% of the pane. The 12 figures under it read as reference                           |
| [Health](https://www.apple.com/health/)                                                           | not measured            | not measured                  | A sentence first, then a ring with one score, then parts in the colours of the strip beside them     |
| [App Store Connect Analytics](https://developer.apple.com/app-store-connect/analytics/)           | n/a                     | 40, 26 and 13, ±15% P         | Two tiers of numbers. Only the top tier gets a line                                                  |
| [Xcode Cloud](https://developer.apple.com/xcode-cloud/)                                           | scale unknown           | not measured                  | Open layout with hairlines, outlined checks, red only for failures                                   |
| [Raycast](https://www.raycast.com/)                                                               | 38 M                    | 13, 11 M                      | Brightness does the ranking: one white name, grey for the rest                                       |
| [Things 3](https://apps.apple.com/us/app/things-3/id904280696?mt=12)                              | 26.5, 36 two-line P     | 13.5, 11 P                    | Progress is a small pie, not "4 of 9". Groups are made by space                                      |
| [Arc](https://arc.net/), discontinued                                                             | one row shown           | 13, 11 P                      | A download is a ring with small text beside it                                                       |
| [Height](https://web.archive.org/web/20220805004115/https://height.app/), shut down, 2022 archive | 33.4 in a scaled demo P | not found                     | An empty cell stays empty instead of showing "-"                                                     |

Apple's [charting guidance](https://developer.apple.com/design/human-interface-guidelines/charting-data) asks for the same order: "you want the data itself to be most prominent, while letting the descriptions and axes provide additional context".

### Closest to orchard

| Product     | Rows                                         | Copy this                                                                                                                                                                                                                                                                                                                                                            | Avoid this                                                                                                                                                             |
| ----------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Railway** | 30 traces, 47 sandboxes, 96 deploys P        | [Usage](https://docs.railway.com/platform/express-release): the bill in white, the estimate in grey, both about 38 px, over one 12 px proportion bar. [Traces](https://docs.railway.com/observability/explorer-traces.png): a 70 by 7 duration bar per row. Deploys as dotted lines on [every chart](https://docs.railway.com/observability/metrics-deployments.png) | [Observability](https://docs.railway.com/observability/dashboard.png): eight equal tiles with 33–36 px numbers, no trend, no status. This is "a bunch of numbers"      |
| **Render**  | 49 services, 65 deploys P                    | [Logs](https://render.com/docs/logging) tint only errors and warnings. [Metrics](https://render.com/docs/service-metrics) draw the limit as a dashed line, so the room left is visible                                                                                                                                                                               | [Overview](https://render.com/docs/render-dashboard): seven columns, none about load, and six filled green badges that say nothing is wrong                            |
| **Fly.io**  | 47 overview, 72 machines P                   | [State written as a word](https://fly.io/changelog/the-dashboard-is-now-easier-to-read-for-you-and-your-agent/), delete buttons made quiet, [an average under each chart](https://community.fly.io/t/managed-postgres-metrics/25883)                                                                                                                                 | [Machine counts](https://community.fly.io/t/scale-and-networking-in-app-overview-page/26511) repeated in four sections, each a box in a box                            |
| **Coolify** | 56 in the picture P, about 48 in its rules D | [Fleet metrics](https://github.com/coollabsio/coolify/blob/077debbb7ba728a12332f3243424d8cc425e1121/resources/views/livewire/fleet/metrics.blade.php), read in source: one strip of six tiles with hairlines, and a 64 by 4 bar in table cells that stays grey until 70%                                                                                             | [Environment table](https://coolify.io/images/screenshots/environment.webp): three of six columns say the same in every row. A normal disk line drawn in the error red |

### What the numbers say together

1. Base text is 13 or 14 px nearly everywhere, with 11 or 12 for the second level. **Density comes from row height, not from smaller type.**
2. Dense lists use rows of 22 to 41 px and default ones 44 to 56.
3. Calm products colour about 1% of the pixels or less, even with 30 to 60 numbers on screen.
4. Two greys do most of the ranking: contrast 12 to 21 for the main text and 4.7 to 8.9 for the second.
5. Density is a named choice where it exists: five heights in Carbon, three each in Fluent, Primer and Radix, and one button on GitHub.
6. The densest screens (Activity Monitor, Raycast, Things, Railway traces) have no cards.

## What people like and dislike

### How this was counted

- 897 separate Hacker News comments from 115 searches and 5 whole threads, read and coded by hand by one reader. Long comments were read as an excerpt around the search words.
- 9 open pages by designers and publications, and public GitHub issues.
- **Agree** and **disagree** count comments that take that side. The rest of what was read was neutral or off topic, so the columns don't add up.
- **Leading** marks a theme whose searches already contained the complaint. Such a row shows that the complaint keeps coming back in separate threads, not how many people share it.
- Hacker News leans toward developers on desktops. That is close to orchard's audience, but it isn't designers, and people post to complain more than to praise.
- Every quote in the first two tables below was matched word for word against its source on 2026-12-31. "…" marks a cut.

### Themes by weight

| Theme                                          | Agree | Disagree | Threads | Leading | What it means for orchard                                          |
| ---------------------------------------------- | ----- | -------- | ------- | ------- | ------------------------------------------------------------------ |
| Too much whitespace, too little on screen      | 38    | 2        | 37      | Yes     | Density is wanted. Spend height on rows, not on headers            |
| Icons without labels, hidden controls          | 33    | 2        | 34      | Yes     | Words on every action except the seven in R-PICK-28                |
| Low-contrast grey text                         | 19    | 0        | 19      | Yes     | Make text quieter by size and weight first; muted text keeps 4.5:1 |
| Translucency hurts legibility (Liquid Glass)   | 19    | 6        | 19      | Partly  | Glass on chrome only, never under data                             |
| Redesigns that move things                     | 19    | 9        | 13      | Partly  | Change composition once, in one release, and keep places           |
| Slow screens (Jira most of all)                | 15    | 0        | 13      | Yes     | Speed counts as design. Density that costs load time loses         |
| Linear is fast, polished, good with a keyboard | 14    | 3        | 17      | Partly  | Copy its restraint and speed, not its colours                      |
| shadcn sites all look the same                 | 12    | 6        | 14      | Partly  | Defaults make sameness: four equal tiles over a chart is the tell  |
| Material is good overall                       | 10    | 10       | 20      | Yes     | Split. The good part is coherence, the bad part is size on desktop |
| Dashboards show data with no order             | 10    | 5        | 13      | Partly  | The complaint is missing priority, not the amount of data          |
| System Settings and App Store Connect are bad  | 10    | 0        | 9       | Yes     | Keep a label within reach of its control                           |
| Everything is a card                           | 9     | 4        | 13      | Partly  | Cards for units, rows for collections                              |
| Material looks generic                         | 6     | 0        | 6       | Yes     | One recognisable trait beats a full default kit                    |
| Coolify's interface is clunky or confusing     | 5     | 1        | 6       | Partly  | Name things as people do: "app", not "destination"                 |
| Carbon is too corporate                        | 2     | 5        | 5       | No      | Not supported here. More people spoke well of it                   |
| Dashboards use too much colour                 | 2     | 3        | 5       | Yes     | Not supported here. Some want more colour                          |

Three beliefs we started with did not hold:

- **"Linear's density is loved."** People praise its speed, polish and keyboard use. We found no comment that praised the density itself. That claim comes from Linear and from design essays.
- **"Carbon is too corporate."** Mentioned, but outweighed.
- **"Too many numbers is the problem."** Dense tools were praised in the same threads. What people object to is numbers with no order and no context.

### Praise

| System         | Quote                                                                                                                   | Source                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Linear         | "It's fast, clean, has keyboard shortcuts and replaces agile terminology with simpler, familiar paradigms."             | [HN, 2022](https://news.ycombinator.com/item?id=31932329)                                      |
| Linear         | "I've used it a bunch for side projects and it's snappy and beautiful."                                                 | [HN, 2020](https://news.ycombinator.com/item?id=25019151)                                      |
| Amazon metrics | "the internal Amazon metrics portal UI is so functional and dense that it was a joy to use."                            | [HN, 2025](https://news.ycombinator.com/item?id=43952868)                                      |
| Dense UI       | "It's one of a vanishingly few examples of a "modern"-looking UI with high information density and minimal whitespace." | [HN, 2021](https://news.ycombinator.com/item?id=27925273)                                      |
| Material       | "A condensed table in material design strikes a nice balance between whitespace and information density in my opinion." | [HN, 2020](https://news.ycombinator.com/item?id=23740286)                                      |
| Material       | "Google's material design. I love it and feel it tied their apps together while making them easier to use."             | [HN, 2017](https://news.ycombinator.com/item?id=14894947)                                      |
| shadcn/ui      | "we came across the beautiful simplicity of shadcn, and decided to go with a black and white theme."                    | [HN, 2024](https://news.ycombinator.com/item?id=39669850)                                      |
| Radix          | "they have the most consistent structure I've seen, with well-defined tokens"                                           | [HN, 2024](https://news.ycombinator.com/item?id=40867812)                                      |
| Carbon         | "IBM Carbon design system is quite neat. IBM Plex typefaces are lovely, as well. I'm a designer"                        | [HN, 2026](https://news.ycombinator.com/item?id=49568341)                                      |
| Vercel         | "I love Vercels design"                                                                                                 | [HN, 2023](https://news.ycombinator.com/item?id=34374750)                                      |
| Stripe         | "their API is a joy to work with, and their dashboard is great."                                                        | [HN, 2020](https://news.ycombinator.com/item?id=22892718)                                      |
| Datadog        | "I LOVE Datadog's dashboards and UI"                                                                                    | [HN, 2022](https://news.ycombinator.com/item?id=32913256)                                      |
| Grafana        | "I really like Grafana. Much prefer it over the chaos that is the Datadog UI."                                          | [HN, 2023](https://news.ycombinator.com/item?id=35070582)                                      |
| Things 3       | "Things 3 is expensive, but it's simple & has a beautiful UI."                                                          | [HN, 2018](https://news.ycombinator.com/item?id=17037208)                                      |
| Raycast        | "Raycast’s strengths are its extensibility, lightweight design, speed"                                                  | [HN, 2026](https://news.ycombinator.com/item?id=49834138)                                      |
| Arc            | "And for UI, they can really take a leaf out of BCNY - Arc browser was good."                                           | [HN, 2026](https://news.ycombinator.com/item?id=50073305)                                      |
| Railway        | "Railway has a blockbuster FTUX, I love deploying and using PostgreSQL databases in the UI without even signing up."    | [HN, 2023](https://news.ycombinator.com/item?id=34949064)                                      |
| Render         | "the dashboard UI is better designed and faster"                                                                        | [HN, 2022](https://news.ycombinator.com/item?id=31185069)                                      |
| Fly.io         | "Fly.io went with "you know grafana and prometheus? yeah, we'll do just that". And I think that's perfect."             | [HN, 2023](https://news.ycombinator.com/item?id=34241054)                                      |
| Liquid Glass   | "it’s not the visual and legibility disaster some have made it out to be"                                               | [MacStories, 2025](https://www.macstories.net/stories/macos-26-tahoe-the-macstories-review/7/) |

### Complaints

| Theme       | System            | Quote                                                                                                                                                        | Source                                                                                                           |
| ----------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Whitespace  | Material          | "Material design v1 is the reason we have extremely low information density and extreme whitespace everywhere."                                              | [HN, 2025](https://news.ycombinator.com/item?id=44010491)                                                        |
| Whitespace  | GitHub            | "This layout wastes a ton of space. Information density feels too low"                                                                                       | [HN, 2020](https://news.ycombinator.com/item?id=23622018)                                                        |
| Whitespace  | Fluent            | "for UI requiring more density, it is less effective."                                                                                                       | [GitHub, 2018](https://github.com/microsoft/fluentui/issues/7397)                                                |
| No order    | Any               | "The problem is not density itself—it’s uncurated density. It’s when everything screams at the same volume."                                                 | [Webdesigner Depot, 2026](https://webdesignerdepot.com/density-vs-clarity-the-core-tension-in-modern-ui-design/) |
| No order    | Any               | "Your dashboard is very hard to read because it is basically just tables and your tables do not give you any visual cue."                                    | [HN, 2020](https://news.ycombinator.com/item?id=23936753)                                                        |
| No order    | Any               | "big scary numbers, awe-inspiring trendlines, and fancy charts … that don't result in anything actionable, because nobody can put it all in context."        | [HN, 2024](https://news.ycombinator.com/item?id=41926383)                                                        |
| No order    | Grafana, Datadog  | "staring at dashboards and still not knowing what the hell is actually broken."                                                                              | [HN, 2025](https://news.ycombinator.com/item?id=44336649)                                                        |
| Cards       | Any               | "cards in cards in cards. everything is a card"                                                                                                              | [HN, 2026](https://news.ycombinator.com/item?id=49869169)                                                        |
| Icons       | Any               | "other people can scan a screen for a desired word MUCH faster than they can scan for a desired icon"                                                        | [HN, 2025](https://news.ycombinator.com/item?id=43525810)                                                        |
| Icons       | macOS 26 menus    | "if everything has an icon, nothing stands out."                                                                                                             | [Tonsky, 2026](https://tonsky.me/blog/tahoe-icons/)                                                              |
| Grey text   | Any               | "Stop using low contrast gray text. I can barely read it. Real designers use different weights, not colors."                                                 | [HN, 2021](https://news.ycombinator.com/item?id=29463055)                                                        |
| Glass       | Liquid Glass      | "Legibility requires contrast, the whole liquid glass transparent background thing kills contrast and thus legibility."                                      | [HN, 2026](https://news.ycombinator.com/item?id=46666035)                                                        |
| Wide rows   | System Settings   | "When the window's wide, it's very easy for the eye to lose the horizontal connection between a label and its toggle/button/etc."                            | [HN, 2025](https://news.ycombinator.com/item?id=46290681)                                                        |
| Neglect     | App Store Connect | "App Store Connect has always been terrible. Bugs linger for years."                                                                                         | [HN, 2022](https://news.ycombinator.com/item?id=30001587)                                                        |
| Sameness    | shadcn/ui         | "Everyone is using it and they all look the same"                                                                                                            | [HN, 2024](https://news.ycombinator.com/item?id=39758293)                                                        |
| Sameness    | Material          | "Every app/website made with Material Design looks generic, and/or low effort"                                                                               | [HN, 2023](https://news.ycombinator.com/item?id=37825020)                                                        |
| Slow        | Jira              | "It shouldn't take several seconds to load my JIRA board."                                                                                                   | [HN, 2020](https://news.ycombinator.com/item?id=24086429)                                                        |
| Slow        | Stripe            | "the extremely slow speed of the Stripe dashboard from Europe"                                                                                               | [HN, 2021](https://news.ycombinator.com/item?id=26930831)                                                        |
| Churn       | GitHub            | "I feel as though they were driven by some need to refresh the look of GitHub, but not by the need of the users."                                            | [HN, 2020](https://news.ycombinator.com/item?id=23701225)                                                        |
| Words       | Coolify           | "the way you create different kinds of resources are confusing in Coolify, like what is a "Git Source" or "Destination", all I want is to run my container." | [HN, 2022](https://news.ycombinator.com/item?id=33078218)                                                        |
| Clunky      | Coolify           | "Incredibly clunky UI/UX."                                                                                                                                   | [HN, 2025](https://news.ycombinator.com/item?id=43590927)                                                        |
| Reliability | Railway           | "Control panel UI not loading or not working, actions failing, deploys randomly failing..."                                                                  | [HN, 2024](https://news.ycombinator.com/item?id=42243421)                                                        |
| Corporate   | Carbon            | "as far as boring enterprisey design systems go I find it criminally underused right now."                                                                   | [HN, 2023](https://news.ycombinator.com/item?id=36079429)                                                        |
| Corners     | Fluent            | "1px borders with huge corner radii that ended up looking “cut off” on standard corporate monitors"                                                          | [HN, 2026](https://news.ycombinator.com/item?id=49224383)                                                        |

### What the maintainers' issues say

- **Carbon has no layout guidance and says so.** Its v12 plan states that teams "lack layout-level guidance, leading to inconsistent density decisions, ad hoc page structures" ([carbon #22750](https://github.com/carbon-design-system/carbon/issues/22750), July 2026). A component library alone doesn't produce composed screens. Orchard is at the same point.
- **Material's web components shipped without density.** People asked from 2020 on: "Density is a fundamental abstraction in our branding identity. Would love to be able to control it with a high level variable" ([material-web #841](https://github.com/material-components/material-web/issues/841#issuecomment-631863830)).
- **MUI users want one switch.** "On some displays, the default component size is too large and occupies the entire screen." ([material-ui #41579](https://github.com/mui/material-ui/issues/41579)).
- **GitHub's new diff view added line height, then got asked for the old one.** "I feel like "Compact line height" should be the default" ([community #163932](https://github.com/orgs/community/discussions/163932), Dec 2025).
- **Coolify's newest dashboard complaint is speed**: "Dashboard UI extremely slow and lagging across all pages" ([coolify #12717](https://github.com/coollabsio/coolify/issues/12717)).

### Not read

- **Reddit**, including r/web_design, r/UXDesign, r/webdev, r/sysadmin and r/selfhosted. It refused our requests, and reading it through an outside archive was blocked too. This is the largest gap, r/selfhosted most of all.
- **X, Bluesky, Mobbin and Dribbble.** One search turned up no post we could open and quote, and X, Mobbin and Dribbble show little without an account. Designers are under-represented as a result.
- **Polaris, Atlassian's own design system and Height**: too little opinion found for a verdict. Geist, Raycast, Arc, Things 3, Render and Fly.io rest on one or two comments each.

## Composition

What separates the screens that work from the ones that don't.

**A focal point.** Railway's usage page, Stocks and Coolify's fleet metrics each have one shape or list that is clearly first. Railway's eight tiles, shadcn's four tiles and Fly's overview have none, so the reader has to rank them. The focal point should also be the thing people came for. On a failing app that's the log. On a healthy one it's traffic.

**Grouping and rhythm.** Distance does the grouping: 8 inside a group, 16 between cards, 24 between groups. Rows of one height can be scanned, and Jira shows what three heights do. Things and Xcode Cloud group with space and hairlines alone.

**Cards or open layout.** A card says "this is one unit". It suits a few unlike things: a chart, a set of limits, a bill. A list of like things needs one container with rows in it. A title needs no container.

**Data as shapes.** Each shape answers one question, so the question picks the shape:

| Question                          | Shape                                | Size                              | Seen in                       |
| --------------------------------- | ------------------------------------ | --------------------------------- | ----------------------------- |
| How close to the limit is it?     | Meter under the value                | 4 high, full width                | Coolify, orchard's Nodes      |
| Is it going up?                   | Sparkline beside the value           | 24 high in a row, 32 in a strip   | Coolify, App Store Connect    |
| Which one is the largest?         | Grey bar behind the row or in a cell | row height, or 64 by 4            | Vercel, Railway, Coolify      |
| What is it made of?               | One proportion bar                   | 8 to 12 high                      | Railway usage, GitHub Pulse   |
| Has it been fine?                 | Strip of equal ticks                 | 24 high, 5 wide, 3 apart          | Vercel status, orchard's Jobs |
| When does it go wrong, and where? | Heat strip, one line per item        | 18 high, up to 5 steps of one hue | our own choice                |
| Is it up?                         | Dot and a word                       | 8                                 | Fly, Coolify                  |

**Number hierarchy.** App Store Connect uses about 40, 26 and 13. Railway uses one size and ranks by tone, white then grey. Both work. What fails is one size and one tone for everything. The unit is always smaller or greyer than its value: "5.31 requests/s" in a single weight, as Railway's tiles have it, is harder to read than it needs to be.

**Alignment.** Things that are compared share a baseline and an edge. Numbers in a column are right-aligned with tabular figures. Charts in a row start at the same y, whatever their header says.

**Colour.** Render tints failed log lines and nothing else. Coolify's bars are grey until they matter. Both make a problem visible from across the room, which six green badges and a green dashboard can't.

## Recommendation for orchard

### Rules

The evidence column says where a rule comes from. "Ours" is a judgement that the research supports but didn't measure.

| Rule                               | Value                                                                                                                                                                                         | Evidence                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **C-1** One grid                   | 12 columns, 16 between, inside the page gutter. Splits: 12, 8+4, 6+6, 4+4+4 and 5+7. Settings use 3+7 with 2 left empty. One left edge on every page                                          | Atlassian (12 and 16); the splits are ours            |
| **C-2** Data first                 | The first row, chart or value starts at most 160 px from the top of the app. Title and actions share one row of 32, then tabs. No card around a title                                         | Whitespace is the top complaint; 160 is ours          |
| **C-3** One hero                   | Exactly one per screen: a 32 px value with its chart, or the main list. It takes 7 or more columns, or it's the only value at 32. When something is failing, the failure is the hero          | Railway usage, Stocks, App Store Connect              |
| **C-4** A value outranks its label | A value is larger or heavier than its label. The unit is 13 or smaller and muted                                                                                                              | Apple's charting guidance, Coolify (20 over 11)       |
| **C-5** Rows for collections       | Anything that can grow is a list or a table in one container. A card holds one unit with at least two facts or a chart. Four equal tiles never open a page                                    | GitHub, Linear, Coolify's own rules; "cards in cards" |
| **C-6** Numbers become shapes      | See [the thresholds](#when-a-number-becomes-a-shape)                                                                                                                                          | Vercel, Coolify, Railway                              |
| **C-7** Rows show activity         | A row for something that runs carries a shape of what it's doing: a sparkline, a bar or a strip                                                                                               | Railway traces; missing in Render and Fly             |
| **C-8** A fact appears once        | One place, one unit. A count that only repeats the length of a list below it goes. So does a column that says the same in every row                                                           | Fly, Coolify's environment table                      |
| **C-9** Colour marks exceptions    | Under 2% of pixels coloured on a healthy screen. Status hues for status only. Meters are neutral until 70% (disk 80%), then amber, and red from 90%. No normal series in red. News is neutral | Measured share; Coolify's thresholds                  |
| **C-10** Peers share baselines     | Cards in one row have the same header height, so charts start at the same y. A header never wraps: shorten the text                                                                           | Ours, from Database, Observe                          |
| **C-11** One title size            | 24/32 on every page                                                                                                                                                                           | Linear and Coolify 24                                 |
| **C-12** Nothing is cut            | A table drops its least useful column before it cuts one                                                                                                                                      | R-MEASURE-17                                          |

### Sizes

**Grid**

| Window       | Columns | Between | Gutter | Splits                                           |
| ------------ | ------- | ------- | ------ | ------------------------------------------------ |
| 1280 and up  | 12      | 16      | 32     | All of them                                      |
| 1024 to 1279 | 12      | 16      | 24     | 8+4 stays, 4+4+4 becomes 6+6 and 12              |
| 768 to 1023  | 6       | 16      | 24     | 6, 3+3. The side column moves under the main one |
| Under 768    | 1       | 16      | 16     | Hero, then what supports it, then lists          |

At 1440 with the sidebar open, the content is 1104 wide and one column is 77. An 8+4 split is 731 and 357.

**Density**

| Part                 | Comfortable, default | Compact  | Touch      |
| -------------------- | -------------------- | -------- | ---------- |
| Table row            | 40                   | 32       | 44 or more |
| Table header         | 40                   | 32       | 44         |
| List row             | 48                   | 36       | 48         |
| Two-line row         | 56                   | 48       | 56         |
| Menu and sidebar row | 36                   | 32       | 44         |
| Log line             | 18                   | 18       | 18         |
| Card padding         | 16                   | 12       | 16         |
| Rows in 900 px       | about 18             | about 23 | n/a        |

- Compact changes heights and padding only. Text keeps its size, as in Carbon.
- It's one choice per person for the whole app, set in the account menu and remembered. Touch ignores it.
- A two-line row in compact may move its second line up beside the first, as GitHub does.
- Row counts assume 170 px of header and margin.

**Type in dense views**

| Role                    | Size              | Weight   | Tone  | How often         |
| ----------------------- | ----------------- | -------- | ----- | ----------------- |
| Hero value              | 32/40             | Semibold | Full  | Once per screen   |
| Page title              | 24/32             | Semibold | Full  | Once              |
| Supporting value        | 20/28 or 17/24    | Semibold | Full  | One size per card |
| Card title              | 13/20             | Semibold | Full  | Once per card     |
| Row name                | 14/20             | Medium   | Full  | Once per row      |
| Other cells, metadata   | 13/20             | Regular  | Muted |                   |
| Second line, label, log | 12/16, logs 12/18 | Regular  | Muted |                   |
| Axis, table header      | 11/16             | Regular  | Muted |                   |

Figures are tabular wherever they stack or change. Muted text keeps a contrast of 4.5:1 on every ground. Low-contrast grey was the third most common complaint, and nobody defended it.

### When a number becomes a shape

| Situation                                | Do this                                                          |
| ---------------------------------------- | ---------------------------------------------------------------- |
| One value with a limit                   | Add a meter at once. "52% of 4 GB", never "2.1 GB, 52%, 4 GB"    |
| One value that changes over time         | Add a sparkline at once                                          |
| Up to 3 values in a card                 | One leads and two support it                                     |
| A 4th value in a card                    | Switch to a table, or to one chart with a legend                 |
| 3 or more values of one kind             | Bars on one shared scale, sorted                                 |
| Parts of a total                         | One proportion bar with a legend                                 |
| 5 or more past results                   | A strip, newest at the right                                     |
| 3 or more items over the same time       | Heat strip, or small charts with one shared scale                |
| Average, minimum, maximum for a series   | Show "now" beside the title. The rest goes in the full-size view |
| A count under 10 that nothing depends on | Words in a sentence: "5 users, 2 organizations"                  |

- As a check on a whole screen: at least one shape for every three numbers. Orchard's Nodes page has 34 and 14 and reads calmly. App, Observe has 46 and 3 and doesn't. The ratio is ours, taken from those two.
- The strip of four values at the top of a monitoring screen is one card with hairlines, and each value has its own line or strip. It isn't four cards.
- Every chart shows its current value in words beside the title, so nobody has to hover (R-CHART-13).
- Age is relative in a row ("7 h ago"). The exact time is in the tooltip.

### Patterns

All five are drawn at 1440 on the C-1 grid, with invented data. Corners, shadows and buttons are placeholders: two other tasks decide those.

#### Overview

![Overview: an alert row, then a list of apps grouped by project in 8 columns, with CPU and recent deploys in 4](assets/pattern-overview.svg)

- The list is the hero: 8 columns, 40 px rows, grouped by project with a header row each. Nine resources fit where four fit today in the docs preview.
- Healthy rows show a dot and a line and no word. "Crashing" and "Building" are the only status words, so they stand out.
- What needs attention is one 56 px row above everything, with its action. It's absent when nothing is wrong.
- On a phone the row keeps the dot, name, line and age. The side column goes underneath.

#### Resource detail

![Resource detail: title row, tabs, a request chart in 8 columns beside CPU, memory and errors, then logs and pods](assets/pattern-detail.svg)

- Title, status and address share one row without a card. The first value is at 160.
- Requests lead with a 32 px value. CPU, memory and errors support it at 17, each with a line, and with a meter when there's a limit.
- The log comes second. When the app is failing, the log and the chart change places.
- Pods are rows with two meters each. Checks and deploys are strips.

#### List and detail

![List and detail: ten two-line deploys in 5 columns, and the chosen one in 7 with its phases as one bar and its log](assets/pattern-list-detail.svg)

- Use it when people compare neighbours or step through them: deploys, job runs, errors, audit entries.
- The bar at the right of each row is the duration, on one scale. The slow deploy is visible without reading a digit.
- Clone, install and build are one proportion bar, and the failed part is red.
- Under 1024 the list fills the page, and a row opens the detail as its own page.

#### Monitoring dashboard

![Monitoring: a strip of four values, one wide chart, three smaller charts and a heat strip per route](assets/pattern-monitoring.svg)

- Three levels: a 72 px strip that answers "is it fine", one wide chart that leads, three equal charts for the causes.
- Here the wide chart is the hero, so no value goes above 20.
- One time range for the page and one shared cross-hair ([metrics.md](metrics.md)). Deploys are dotted lines across every chart.
- Normal traffic is grey. Only 4xx and 5xx have a hue.

#### Settings

![Settings: a 3 column list of sections and a 7 column stack of grouped cards](assets/pattern-settings.svg)

- Sections at the left in 3 columns, groups in 7. The remaining 2 stay empty so that a label is never far from its control, the main complaint about Apple's System Settings.
- Rows of 56, label at the left, a control of 280 at the right. A setting shows what it affects when we know it: "2.1 GB used at peak" beside the memory limit.
- No meters or charts for decoration, and no identity card on top.
- On a phone the section list is its own page and controls go under their labels.

### What to avoid

| Avoid                                                      | Because                                                                               | Rule      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------- |
| A header card, tabs, sub-tabs and a filter before any data | Whitespace is the most frequent complaint: 38 comments against 2                      | C-2       |
| Actions shown as an unlabelled icon, or only on hover      | 33 against 2. The seven in R-PICK-28 stay, and a hidden control needs a second way in | R-PICK-28 |
| Ranking by ever paler grey                                 | 19 against 0. Use size and weight first                                               | C-4       |
| Glass under data                                           | 19 against 6                                                                          | none new  |
| Changing the layout a little every month                   | 19 against 9. Move a screen once, whole                                               | none new  |
| Four equal tiles over a chart                              | The recognisable template, and it has no focal point                                  | C-3, C-5  |
| Equal weight for everything                                | "uncurated density … everything screams at the same volume"                           | C-3       |
| Cards in cards                                             | 9 against 4                                                                           | C-5       |
| Large areas of green                                       | Healthy things shout, and the one red thing is lost                                   | C-9       |
| Smaller type to fit more                                   | No measured product does it. Lower the row instead                                    | Density   |

### Current rules that would change

Nothing below has been changed. Each needs a yes before someone builds it.

| Where                               | Today                                        | Proposed                                                                                  |
| ----------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| R-TEXT-1, R-TEXT-2                  | 32 on top-level pages, 24 on details         | 24 on every page. 32 is kept for the hero value                                           |
| R-MEASURE-3, R-LAYOUT-3             | Card padding 12                              | 16 comfortable, 12 compact. Keeping 12 for both also works with every rule here           |
| R-MEASURE-4, R-SPACE-3              | One set of row heights                       | A compact set beside it                                                                   |
| R-MEASURE-10                        | Card grid that fills with 240 px columns     | Only for up to 8 units with a picture or a chart. Pages use the C-1 splits                |
| The dashboard sample in `AGENTS.md` | Four equal metrics in one card, then a chart | The monitoring strip, with a shape per value. Agents copy this sample, so it matters most |

Suggested order: the shared page header (C-2, C-11) first, since it fixes the most screens at once. Then the grid (C-1), then Your apps, App overview and Observe, and compact mode last.

## Which screens break this

All shots are 1440 by 900 in the light theme, from orchard's mock data and the docs app on 2026-12-31. First data is how far the first row, chart or value sits from the top of the app. Numbers are values on the first screen, axis ticks and table cells included, ages and log lines left out; shapes are charts, meters, bars and strips. Blue marks match the numbers below each picture. Clipping, depth and button alignment belong to two other tasks; they're listed here only where they break composition.

| Screen                                                                | First data | Numbers / shapes     | What breaks                                                            | Rules         |
| --------------------------------------------------------------------- | ---------- | -------------------- | ---------------------------------------------------------------------- | ------------- |
| App, Observe                                                          | 318 px     | 46 / 3               | Value smaller than its title, 20 table figures under 2 charts          | C-2, C-4, C-6 |
| Usage, and `/screens/usage`                                           | 248 px     | 12 / 9               | Four equal tiles, no focal point, a card around the title              | C-2, C-3, C-5 |
| Your apps, and `/screens/your-apps`                                   | 104 px     | 10 / 0               | All 11 projects and apps in cards, no activity shown, repeated status  | C-5, C-7, C-8 |
| App, Overview, and `/screens/app`                                     | 242 px     | 10 / 4, plus the log | A healthy log is the focal point, the error rate is the smallest thing | C-3, C-9      |
| Database, Overview                                                    | 232 px     | 10 / 7, plus the log | Same focal point problem, disk use stated three ways                   | C-3, C-8      |
| Database, Observe                                                     | 344 px     | 39 / 6               | A wrapped header pushes one chart 32 px below its neighbours           | C-2, C-10     |
| Admin, Overview                                                       | 360 px     | 4 / 0                | Four cards for four small numbers, a card around the title             | C-2, C-5, C-6 |
| Jobs, and `/screens/jobs`                                             | 88 px      | 0 / 3                | A third title size and a second left edge                              | C-1, C-11     |
| Admin, Nodes                                                          | 308 px     | 34 / 14              | Closest to the target. Only the header breaks it                       | C-2           |
| `/screens/members`                                                    | 328 px     | 0 / 0                | The last column is cut in the preview frame                            | C-12          |
| `/screens/database`, `/screens/logs`                                  | 260 px     | 0 / 0, plus the log  | Header card, tabs and a filter row before the first line               | C-2, C-3      |
| `/screens/job`                                                        | 184 px     | 0 / 0                | Two half-width cards that hold one short line each                     | C-5           |
| `/screens/project`                                                    | 360 px     | 0 / 0                | A 248 px banner above the tabs, and tabs that scroll sideways          | C-2, C-9      |
| `/screens/org-settings`, `/screens/user-settings`, `/screens/new-app` | n/a        | 0 / 0                | A 96 px identity card repeated on every section                        | C-2           |

`/screens/sign-in` and `/screens/setup` hold one task each and have nothing to compose; the density rules don't apply to them.

The same three splits recur across screens. The side column starts at x = 1110 on Your apps and Project, at 988 on App, Database and Usage, and the settings column at 524. Moving between them, the right half of the page jumps by 122 px. One grid (C-1) fixes all of them at once.

### App, Observe

![App metrics with four marked problems](assets/orchard-app-metrics.webp)

1. Three stacked rows of controls: identity card, tabs, sub-tabs with the time range. The first chart starts at 318 px, 35% down the screen.
2. "12/s" is 13 px and its label "Requests" is 15 px. The answer is quieter than the question.
3. Average, minimum, maximum and now for four series are 16 figures, all visible by default. Show "now" and put the rest behind the full-size view.
4. The chart-type switch repeats in every card header, louder than the value beside it. Show it on hover and keyboard focus, and in the full-size view.

### Usage

![Usage with three marked problems](assets/orchard-usage.webp)

1. A 104 px card holds the word "Usage" and three counts. As a plain title row it takes 32.
2. CPU, memory, pods and services have the same size, weight and shape. CPU is the one that runs out first here, at 21%, but nothing says so. Each tile also says its share twice, as text and as a meter.
3. About 240 px stay empty while there's no line over time anywhere on the page.

The "By project" bars are right: sorted, one hue, the name inside the bar.

### Your apps

![Your apps with three marked problems](assets/orchard-dashboard.webp)

1. Four closed projects take 392 px, and three of them say only "All running". As 40 px rows they take 160.
2. Six bordered cards inside a bordered tray, 104 px each, with a name, an address, a word and an age. None shows whether the app is busy.
3. "worker, Crashing" is on screen three times: here, in its card and on the project header.

![The docs copy of the same screen](assets/docs-your-apps.webp)

In the docs preview the tray falls to one column (1), so four resources fill the whole first screen.

### App, Overview

![App overview with three marked problems](assets/orchard-app-overview.webp)

1. The log is the biggest thing on the page, 664 by 443 px, while the app is healthy. It deserves that place when something is failing.
2. The error rate is the figure people open this page for, and it has the smallest card and no line.
3. Three announcements in amber, green and blue are the only large areas of colour. None is about this app, and green here means "news", not "healthy".

### Database

![Database overview with three marked problems](assets/orchard-db-overview.webp)

1. The log again. Checkpoint messages are the calmest content here and get the most room.
2. This list is the best pattern in orchard: label, one bold value, muted unit, line. It should be the model for the other screens and move to the top.
3. "4915 MB of data", "20GB disk" and "4.8 of 20.0 GB" are one fact in three units.

![Database metrics with two marked problems](assets/orchard-db-metrics.webp)

1. "5.53 GB of 20.00 GB · 28%" doesn't fit beside its title and wraps, so this chart starts 32 px below its two neighbours. "28% of 20 GB" fits.
2. A table with one row under every chart repeats the value in the header.

### Admin

![Admin overview with two marked problems](assets/orchard-admin.webp)

1. A 72 px card around two words, on every admin page.
2. Four cards for 5, 2, 6 and 13. One line of text says the same: "5 users, 2 organizations, 6 projects, 13 apps".

![Admin nodes with two marks](assets/orchard-admin-nodes.webp)

1. The same header card.
2. Worth keeping: the used figure in full tone, "of 32" muted, a meter under both, amber only when it's nearly full. 34 numbers read calmly because 14 meters carry them.

### Jobs

![Jobs with three marked problems](assets/orchard-jobs.webp)

1. The title is 20 px here, 24 on details and 32 on Your apps, and the page starts at x = 388 instead of 308.
2. Three jobs in three cards of 72 to 100 px. As two-line rows of 56 they take 168.
3. Worth keeping: the run strip. It tells the history of ten runs without a single number.

### Members

![Docs members screen with two marked problems](assets/docs-members.webp)

1. "Turn off access" is cut at the frame's edge at 1440. The table is 680 px wide in a 584 px card. Orchard's own page has room for it.
2. The title and its controls take two rows here and one in orchard.

## Couldn't check

- **Signed-in products.** No account was used for Linear, Vercel, Stripe, Datadog, Shopify, Jira Cloud, Railway, Render, Fly.io or Coolify. Some of the official pictures are old; Railway's service pages are from January 2025.
- **Not found at all**: grid columns for Linear, Vercel, Stripe and Datadog, a dense official screen from Carbon or Radix, and pictures of Fly.io's logs, deploys and settings.
- **Unknown scale**: Stocks, Xcode Cloud, Height and Fly.io's Postgres charts give ratios only.
- **Phone layouts of the products** weren't measured. What we say about phones is our own.
- **The five patterns are drawings.** Nobody has used them yet. Test the overview and the detail page with real data before building the rest.
