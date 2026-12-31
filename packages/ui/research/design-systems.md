# Design systems and composition

Decision: how an orchard screen is laid out, how dense it is, and when a number becomes a shape.

Read and measured on 2026-12-30 and 31. This is research: no component changed. Chart behaviour is in [metrics.md](metrics.md) and motion is in [physical-motion.md](physical-motion.md).

## Recommendation in short

Orchard's parts are fine. Its screens lack an order: headers take the first third, equal cards compete, and values sit there without a scale. The screens that people find calm and dense do the same few things, and so should we.

1. **One grid.** 12 columns with 16 between them, at most 1344 wide, and five allowed splits. Today the side column starts at three different places.
2. **Data starts within 160 px of the top**, or 200 under a second row of tabs. The title is a plain row, not a card. App, Observe starts at 318 today.
3. **One thing leads.** One hero value at 32 px or one main list. Everything else is 20 px or less.
4. **Rows for collections, cards for units.** Orchard's own list view of Your apps is the closest thing we have to the target, so the overview pattern is built on it.
5. **A number gets a scale.** A limit makes it a meter, time makes it a line, three of a kind make it bars, and past states make it a strip that is grey where all went well.
6. **Colour means something is wrong or changing.** Healthy things keep a small dot and a quiet grey word, and a healthy screen has less than 2% of its pixels coloured.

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
- A second, separate search on 2026-12-31 for each place that isn't Hacker News: 20 posts on X, public Bluesky threads, the 50 top comments of one Lemmy thread, Mobbin's own study, critiques of Dribbble, design blogs, and pages that quote Reddit. They're in the **Elsewhere** column as agree / disagree and in [their own table](#outside-hacker-news).
- **Agree** and **disagree** count Hacker News comments that take that side. The rest of what was read was neutral or off topic, so the columns don't add up.
- **Leading** marks a theme whose searches already contained the complaint. Such a row shows that the complaint keeps coming back in separate threads, not how many people share it.
- Hacker News leans toward developers on desktops. That is close to orchard's audience, but it isn't designers, and people post to complain more than to praise.
- Every quote was matched word for word against its source on 2026-12-31. "…" marks a cut.

### Themes by weight

Sorted by agreement on Hacker News and elsewhere together.

| Theme                                          | Agree | Disagree | Elsewhere | Threads | Leading | What it means for orchard                                                                   |
| ---------------------------------------------- | ----- | -------- | --------- | ------- | ------- | ------------------------------------------------------------------------------------------- |
| Too much whitespace, too little on screen      | 38    | 2        | 9 / 4     | 37      | Yes     | Density is wanted. Spend height on rows, not on headers, and keep space between groups      |
| Icons without labels, hidden controls          | 33    | 2        | none      | 34      | Yes     | Words on every action except the seven in R-PICK-28                                         |
| Low-contrast grey text                         | 19    | 0        | 2 / 0     | 19      | Yes     | Make text quieter by size and weight first; muted text keeps 4.5:1                          |
| Translucency hurts legibility (Liquid Glass)   | 19    | 6        | none      | 19      | Partly  | Glass on chrome only, never under data                                                      |
| Redesigns that move things                     | 19    | 9        | none      | 13      | Partly  | Change composition once, in one release, and keep places                                    |
| Slow screens (Jira most of all)                | 15    | 0        | 1 / 0     | 13      | Yes     | Speed counts as design. Density that costs load time loses                                  |
| shadcn sites all look the same                 | 12    | 6        | 4 / 2     | 14      | Partly  | Defaults make sameness: four equal tiles over a chart is the tell. The strongest theme on X |
| Linear is fast, polished, good with a keyboard | 14    | 3        | 1 / 0     | 17      | Partly  | Copy its restraint and speed, not its colours                                               |
| Dashboards show data with no order             | 10    | 5        | 4 / 1     | 13      | Partly  | Missing priority first, then amount. Fewer values, each with a scale                        |
| Material is good overall                       | 10    | 10       | split     | 20      | Yes     | Split. The good part is coherence, the bad part is size on desktop                          |
| System Settings and App Store Connect are bad  | 10    | 0        | none      | 9       | Yes     | Keep a label within reach of its control                                                    |
| Everything is a card                           | 9     | 4        | none      | 13      | Partly  | Cards for units, rows for collections                                                       |
| Coolify's interface is clunky or confusing     | 5     | 1        | 3 / 0     | 6       | Partly  | Name things as people do: "app", not "destination"                                          |
| Material looks generic                         | 6     | 0        | none      | 6       | Yes     | One recognisable trait beats a full default kit                                             |
| Dashboards use too much colour                 | 2     | 3        | none      | 5       | Yes     | Not supported here. Some want more colour                                                   |
| Carbon is too corporate                        | 2     | 5        | 0 / 1     | 5       | No      | Not supported here. More people spoke well of it                                            |

"None" means that the second search found no post we could open and quote. It doesn't mean that nobody says it.

Adding the other places moved three things. Sameness of shadcn sites went up one place, past praise for Linear. The case against whitespace stays first but is less one-sided: outside Hacker News 9 agree and 4 defend the space. And "too many numbers" has real support on X, which it didn't have on Hacker News.

Three beliefs we started with, and how they held:

- **"Linear's density is loved."** Not on Hacker News, where people praise its speed, polish and keyboard use, and not on X or Bluesky. Design blogs do praise it: "Linear shows a lot of information without feeling cluttered." So it's a view held by designers who write, not one we found among users.
- **"Carbon is too corporate."** Outweighed on Hacker News, 2 against 5. Elsewhere we found no post for it and one kind word against it. [One catalogue](https://designsystems.one/design-systems/carbon-design) calls its identity "intentionally enterprise", as a description. This stays open, since the design blogs that may say it refused our requests.
- **"Too many numbers is the problem."** Not on Hacker News, where dense tools were praised in the same threads and people object to numbers with no order. Elsewhere it's split: two people on X and Mobbin's study ask for fewer, one design blog says "density is the feature". Our rules serve both: at most three values in a card, each with a scale.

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

### Outside Hacker News

| Where                | Theme                | Quote                                                                                                           | Source                                                                                                             |
| -------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| X                    | Sameness             | "all websites started to look the same", about shadcn                                                           | [Dhravya Shah, 2023](https://x.com/DhravyaShah/status/1740101355673698659)                                         |
| X                    | Sameness             | "Many of them look the same. Or worse - they look broken."                                                      | [Matt Wierzbicki, 2026](https://x.com/matsugfx/status/2024494780353531907)                                         |
| X                    | Sameness, against    | "Do all shadcn/ui apps look the same? No. They don't have to."                                                  | [shadcn, 2024](https://x.com/shadcn/status/1849934533111709875)                                                    |
| X                    | Too many numbers     | "Too many panels and engineers stop reading the dashboard entirely."                                            | [Willie, 2026](https://x.com/willie_sre/status/2052085670764556577)                                                |
| X                    | Too many numbers     | "The fewer the number of numbers you look at the better."                                                       | [Maximilian Fleitmann, 2022](https://x.com/maxfleit/status/1555206944788336640)                                    |
| X                    | Slow                 | "The new Vercel dashboard UI looks good, but I miss the speed of the old UI."                                   | [Ranjith, 2026](https://x.com/MakeDesignPop/status/2014588064958677420)                                            |
| X                    | Linear               | "In many ways it's great – fast, pretty design, slick animations, etc.", before a complaint about accessibility | [Devon Govett, 2024](https://x.com/devongovett/status/1850278001747112395)                                         |
| X                    | Grafana, praise      | "Using beautiful Grafana dashboards for everything internally, so much nicer than Tensorboard."                 | [Alexander Long, 2025](https://x.com/_AlexanderLong/status/1939552062301442469)                                    |
| X                    | Coolify              | "People have been asking for a UI update for over two years."                                                   | [Coolify itself, 2026](https://x.com/coolifyio/status/2087512759239877002)                                         |
| Bluesky              | Whitespace           | "modern apps have all cargo culted better-looking but functionally worse low information density UIs"           | [jacob.gold, 2024](https://bsky.app/profile/jacob.gold/post/3lcvjkigwv22q)                                         |
| Bluesky              | Density              | "Not high density, high comprehension."                                                                         | [oyin.bo, 2024, in reply](https://bsky.app/profile/oyin.bo/post/3lcvkinszr226)                                     |
| Lemmy                | Whitespace           | "My main complaint is the amount of padding everything has", about Material You                                 | [Lemmy, 2023](https://lemmy.ml/comment/1014884)                                                                    |
| Lemmy                | Whitespace, contrast | "so much padding everywhere, and so little contrast"                                                            | [Lemmy, 2023](https://lemmy.world/comment/585257)                                                                  |
| Reddit, second-hand  | Whitespace           | "The most common complaint? Wasted screen space.", a reporter on Reddit's own new layout                        | [PiunikaWeb, 2025](https://piunikaweb.com/2025/10/08/redditors-slam-new-desktop-ui-experiment-wasted-space/)       |
| Reddit, second-hand  | No order             | "Numbers with nothing to compare them to", from an agency's list drawn from Reddit, clients and audits          | [Eleken](https://www.eleken.co/blog-posts/admin-dashboard-ui)                                                      |
| Mobbin               | Amount               | "Most dashboards show you the data. The best ones almost protect you from it.", after 2,108 dashboards          | [Mobbin, 2026](https://mobbin.com/blog/what-good-dashboard-design-looks-like)                                      |
| Dribbble, a critique | Empty states         | "Almost none of them show what that dashboard looks like when the user is new and has no data yet."             | [Vandelay Design](https://www.vandelaydesign.com/dribbble-real-design-work/)                                       |
| Design blog          | Linear               | "Linear shows a lot of information without feeling cluttered."                                                  | [Blake Crosley](https://blakecrosley.com/guides/design/linear)                                                     |
| Design blog          | Density              | "On a dashboard, density is the feature."                                                                       | [Joe Chiang](https://joechiang.com/blog/why-most-dashboards-fail)                                                  |
| Developer blog       | Coolify              | "Managing complex setups can feel clunky."                                                                      | [dev.to](https://dev.to/ameistad/self-hosted-deployment-tools-compared-coolify-dokploy-kamal-dokku-and-haloy-2npd) |

The numbers here are small, so they can support or weaken a theme but not rank one.

### What the maintainers' issues say

- **Carbon has no layout guidance and says so.** Its v12 plan states that teams "lack layout-level guidance, leading to inconsistent density decisions, ad hoc page structures" ([carbon #22750](https://github.com/carbon-design-system/carbon/issues/22750), July 2026). A component library alone doesn't produce composed screens. Orchard is at the same point.
- **Material's web components shipped without density.** People asked from 2020 on: "Density is a fundamental abstraction in our branding identity. Would love to be able to control it with a high level variable" ([material-web #841](https://github.com/material-components/material-web/issues/841#issuecomment-631863830)).
- **MUI users want one switch.** "On some displays, the default component size is too large and occupies the entire screen." ([material-ui #41579](https://github.com/mui/material-ui/issues/41579)).
- **GitHub's new diff view added line height, then got asked for the old one.** "I feel like "Compact line height" should be the default" ([community #163932](https://github.com/orgs/community/discussions/163932), Dec 2025).
- **Coolify's newest dashboard complaint is speed**: "Dashboard UI extremely slow and lagging across all pages" ([coolify #12717](https://github.com/coollabsio/coolify/issues/12717)).

### Not read

| Place                             | What was tried                                                                                                                | What came of it                                                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Reddit                            | Direct requests, which it refused. Then ordinary searches for pages that quote its threads, also for r/selfhosted on Coolify  | Two pages that quote or sum it up, and neither links its threads. No thread was read, and we didn't go around the block. This is the largest gap |
| X                                 | Searches for Linear, Carbon, shadcn, Vercel, Grafana, Coolify and dashboards, then each post through X's public embed service | 20 posts. Nobody praised Linear's density or called Carbon corporate. Replies can't be read this way                                             |
| Bluesky                           | Public post pages found by search. Its own search refused us                                                                  | One density thread and one post on shadcn. Nothing usable on Linear's density, Carbon or Liquid Glass                                            |
| Mobbin                            | Its blog and open pages                                                                                                       | One study. It publishes no comments by users                                                                                                     |
| Dribbble                          | Three dashboard shots, its stories and critiques of it elsewhere                                                              | The shot pages came back empty, so no comments under shots were read                                                                             |
| Medium and two design collections | Carbon reviews                                                                                                                | Refused. Search excerpts exist, and they aren't quoted here                                                                                      |

Too little opinion was found for a verdict on Polaris, Atlassian's own design system and Height. Geist, Raycast, Arc, Things 3, Render and Fly.io rest on one or two comments each.

## Composition

What separates the screens that work from the ones that don't.

**A focal point.** Railway's usage page, Stocks and Coolify's fleet metrics each have one shape or list that is clearly first. Railway's eight tiles, shadcn's four tiles and Fly's overview have none, so the reader has to rank them. The focal point should also be the thing people came for. On a failing app that's the log. On a healthy one it's traffic.

**Grouping and rhythm.** Distance does the grouping: 8 inside a group, 16 between cards, 24 between groups. Rows of one height can be scanned, and Jira shows what three heights do. Things and Xcode Cloud group with space and hairlines alone.

**Cards or open layout.** A card says "this is one unit". It suits a few unlike things: a chart, a set of limits, a bill. A list of like things needs one container with rows in it. A title needs no container.

**Data as shapes.** Each shape answers one question, so the question picks the shape:

| Question                          | Shape                                        | Size                              | Seen in                       |
| --------------------------------- | -------------------------------------------- | --------------------------------- | ----------------------------- |
| How close to the limit is it?     | Meter under the value                        | 4 high, full width                | Coolify, orchard's Nodes      |
| Is it going up?                   | Sparkline beside the value                   | 24 high, 16 in a 32 px row        | Coolify, App Store Connect    |
| Which one is the largest?         | Grey bar behind the row or in a cell         | row height, or 64 by 4            | Vercel, Railway, Coolify      |
| What is it made of?               | One proportion bar                           | 8 to 12 high                      | Railway usage, GitHub Pulse   |
| Has it been fine?                 | Strip of equal ticks, grey unless one failed | 24 high, 5 wide, 3 apart          | Vercel status, orchard's Jobs |
| When does it go wrong, and where? | Heat strip, one line per item                | 18 high, up to 5 steps of one hue | our own choice                |
| Is it up?                         | Dot and a word                               | 8                                 | Fly, Coolify                  |

**Number hierarchy.** App Store Connect uses about 40, 26 and 13. Railway uses one size and ranks by tone, white then grey. Both work. What fails is one size and one tone for everything. The unit is always smaller or greyer than its value: "5.31 requests/s" in a single weight, as Railway's tiles have it, is harder to read than it needs to be.

**Alignment.** Things that are compared share a baseline and an edge. Numbers in a column are right-aligned with tabular figures. Charts in a row start at the same y, whatever their header says.

**Colour.** Render tints failed log lines and nothing else. Coolify's bars are grey until they matter. Both make a problem visible from across the room, which six green badges and a green dashboard can't.

## Recommendation for orchard

### Rules

The evidence column says where a rule comes from. "Ours" is a judgement that the research supports but didn't measure.

| Rule                               | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Evidence                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **C-1** One grid                   | 12 columns, 16 between, inside the page gutter, at most 1344 wide and centred beyond that. Splits: 12, 8+4, 6+6, 4+4+4 and 5+7. Settings use 3+7 with 2 left empty. One left edge on every page                                                                                                                                                                                                                                                                                                               | Atlassian (12 and 16), 1344 is our widest page today; the splits are ours |
| **C-2** Data first                 | The first row, chart or value starts at most 160 px from the top of the app, or 200 when the page has a second row of tabs. Title and actions share one row of 32, then tabs. No card around a title                                                                                                                                                                                                                                                                                                          | Whitespace is the top complaint; 160 and 200 are ours                     |
| **C-3** One hero                   | Exactly one per screen: a 32 px value with its chart, the main list, or the chosen item beside its list. It takes 7 or more columns, and no other value is 32. When something is failing, the failure comes first. Settings and forms have no hero                                                                                                                                                                                                                                                            | Railway usage, Stocks, App Store Connect                                  |
| **C-4** A value outranks its label | A value is larger or heavier than its label. The unit is 13 or smaller and muted                                                                                                                                                                                                                                                                                                                                                                                                                              | Apple's charting guidance, Coolify (20 over 11)                           |
| **C-5** Rows for collections       | Anything that can grow is a list or a table in one container. A card holds one unit with at least two facts or a chart. Four equal tiles never open a page                                                                                                                                                                                                                                                                                                                                                    | GitHub, Linear, Coolify's own rules; "cards in cards"                     |
| **C-6** Numbers become shapes      | See [the thresholds](#when-a-number-becomes-a-shape)                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Vercel, Coolify, Railway                                                  |
| **C-7** Rows show activity         | A row for something that runs carries a shape of what it's doing: a sparkline, a bar or a strip                                                                                                                                                                                                                                                                                                                                                                                                               | Railway traces; missing in Render and Fly                                 |
| **C-8** A fact appears once        | One place, one unit. A count that only repeats the length of a list below it goes. So does a column that says the same in every row. Three repeats are allowed: an alert that adds the cause and an action, a group header that sums up rows it can hide, and a chosen row in its own detail                                                                                                                                                                                                                  | Fly, Coolify's environment table; the exceptions are ours                 |
| **C-9** Colour marks exceptions    | Under 2% of pixels coloured on a healthy screen. Every state has a word: muted when healthy, in the status hue when not. A healthy tick in a strip is the same neutral grey as a bar, and only a failed one is red. Meters are neutral until 70% (disk 80%), then amber, and red from 90%. A chart with one series is neutral. Series that are a status take the status hue, or grey when normal. Unlike series side by side keep today's fixed colours. News is neutral, and a switch that is on stays green | Measured share; Coolify's thresholds; R-COLOR-6                           |
| **C-10** Peers share baselines     | Cards in one row have the same header height, so charts start at the same y. A header never wraps: our own words get shorter, and names follow [the rule for long names](#long-names)                                                                                                                                                                                                                                                                                                                         | Ours, from Database, Observe                                              |
| **C-11** One title size            | 24/32 on every page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Linear and Coolify 24                                                     |
| **C-12** Nothing is cut            | No text is clipped at an edge. A table drops its least useful column before it shortens one. Only names that people type may end in "…", as [below](#long-names)                                                                                                                                                                                                                                                                                                                                              | R-MEASURE-17                                                              |

### Sizes

**Grid**

| Window       | Columns | Between | Gutter | Splits                                           |
| ------------ | ------- | ------- | ------ | ------------------------------------------------ |
| 1280 and up  | 12      | 16      | 32     | All of them                                      |
| 1024 to 1279 | 12      | 16      | 24     | 8+4 stays, 4+4+4 becomes 6+6 and 12              |
| 768 to 1023  | 6       | 16      | 24     | 6, 3+3. The side column moves under the main one |
| Under 768    | 1       | 16      | 16     | Hero, then what supports it, then lists          |

At 1440 with the sidebar open, the content is 1104 wide and one column is 77. An 8+4 split is 731 and 357. The grid stops growing at 1344, where a column is 97; on a wider window it sits centred with equal space at both sides, as our widest pages do today. Running text and forms inside it stay at 768 or less.

**Density**

| Part                                | Comfortable, default | Compact  | Touch      |
| ----------------------------------- | -------------------- | -------- | ---------- |
| Table row                           | 40                   | 32       | 44 or more |
| Table header                        | 40                   | 32       | 44         |
| One-line row for an app or database | 32                   | 32       | 44         |
| List row                            | 48                   | 36       | 48         |
| Two-line row                        | 56                   | 48       | 56         |
| Menu and sidebar row                | 36                   | 32       | 44         |
| Log line                            | 18                   | 18       | 18         |
| Card padding                        | 16                   | 12       | 16         |
| Rows in 900 px                      | about 18             | about 23 | n/a        |

- Compact changes heights and padding only. Text keeps its size, as in Carbon.
- It's one choice per person for the whole app, set in the account menu and remembered. Touch ignores it.
- It doesn't replace the Cards and List switch on Your apps. That one picks a view, is remembered as it is today, and stays beside the search.
- A two-line row in compact may move its second line up beside the first, as GitHub does.
- Row counts assume 170 px of header and margin.

**Type in dense views**

| Role                                  | Size                           | Weight   | Tone  | How often         |
| ------------------------------------- | ------------------------------ | -------- | ----- | ----------------- |
| Hero value                            | 32/40                          | Semibold | Full  | Once per screen   |
| Page title                            | 24/32                          | Semibold | Full  | Once              |
| Supporting value                      | 20/28 or 17/24                 | Semibold | Full  | One size per card |
| Card title                            | 15/20                          | Semibold | Full  | Once per card     |
| Row name                              | 14/20                          | Medium   | Full  | Once per row      |
| Other cells, metadata                 | 13/20, or 12/16 in a 32 px row | Regular  | Muted |                   |
| Second line, label, table header, log | 12/16, logs 12/18              | Regular  | Muted |                   |
| Axis ticks                            | 11/16                          | Medium   | Muted |                   |

Figures are tabular wherever they stack or change. Muted text keeps a contrast of 4.5:1 on every ground. Low-contrast grey was the third most common complaint, and nobody defended it.

### When a number becomes a shape

| Situation                                | Do this                                                                                                                            |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| One value with a limit                   | Add a meter at once. "52% of 4 GB", never "2.1 GB, 52%, 4 GB"                                                                      |
| One value that changes over time         | Add a sparkline at once                                                                                                            |
| Up to 3 values in a card                 | One leads and two support it                                                                                                       |
| A 4th value in a card                    | Switch to a table, or to one chart with a legend                                                                                   |
| 3 or more values of one kind             | Bars on one shared scale, sorted                                                                                                   |
| Parts of a total                         | One proportion bar with a legend                                                                                                   |
| 5 or more past results                   | A strip, newest at the right: neutral grey ticks, red for a failure, an outline for no data. As many as fit, 41 in a 4 column card |
| 3 or more items over the same time       | Heat strip for at most 5 items, or small charts with one shared scale                                                              |
| Average, minimum, maximum for a series   | Show "now" beside the title. The rest opens under the chart from a visible "Figures" button                                        |
| A count under 10 that nothing depends on | Words in a sentence: "5 users, 2 organizations"                                                                                    |

- As a check on a whole screen: at least one shape for every three numbers. Orchard's Nodes page has 34 and 14 and reads calmly. App, Observe has 46 and 3 and doesn't. The ratio is ours, taken from those two.
- No row of values above the charts that plot them. The value lives in its chart's header (C-8).
- A setting with a limit gets the same meter as everywhere else: "2.1 GB used at peak" and a meter under the memory limit. A setting without one gets no decoration.
- Every chart shows its current value in words beside the title, so nobody has to hover (R-CHART-13).
- Age is relative in a row ("7 h ago"). The exact time is in the tooltip.

### Many results and many items

- **Few results**: one tick each, for deploys and job runs. Older ones than fit are on the page the strip opens.
- **More results than ticks**: each tick is an equal slice of time. Checks every minute are 1,440 a day, so with 41 ticks a slice is 35 minutes. A slice takes its worst result, so one failure in it makes it red. The words above count results, not slices: "2 of 1,440 failed, 3 h ago". Its tooltip gives the time and the count.
- **Heat strips**: the 5 worst items, worst first, then "All 214 routes", which opens the full list. 32 slices in 8 columns, 16 on a phone, each the sum of its time.
- **Ranked lists**: 5 rows and the same kind of button.
- **Alerts**: always one row of 48 px, however many things fail. One failure shows its name, cause and action. Several show "7 apps are failing", the first two names and "Show failing", which filters the list under it. The first data stays within C-2 in an outage.

### Long names

App, project, domain, branch and commit names belong to people, so they can't be rewritten. They stay on one line and end in "…", with the full name in a tooltip on hover, focus and a long press. Test them with the names in R-STATE-4.

The title row gives up room in this order, and the actions never move:

1. Age, commit and branch go to a second line, whatever the window's width. The first data then starts 24 lower, still within C-2.
2. The address ends in "…", but keeps 160 px. Then it joins the second line.
3. The project in the breadcrumb ends in "…", at 80 px or more.
4. The app name ends in "…" last, at 200 px or more. On a phone it has a line of its own and the actions go below it.

In a row the address gives way first, then the name. The state word and the numbers never do.

### When there is no data

A failed fetch must never look like a calm zero. Every hero, shape and list has these states, in the same box, so nothing moves (R-STATE-1):

| State                          | Hero value and chart                                                                           | Meter, line or strip in a card or row                              | List                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Loading, first time            | Skeleton of the value and an empty plot                                                        | Skeleton of the same size                                          | Skeleton rows of the real height (R-STATE-2)                              |
| Loading again                  | The old data stays, with a quiet progress mark after 300 ms (R-STATE-3)                        | The old data stays                                                 | The old rows stay                                                         |
| Nothing yet, such as a new app | No number. One sentence and the next step: "No requests yet" and "Add a domain"                | "No data yet" in muted text, no line and no empty meter            | One sentence and the action that adds the first item                      |
| Really zero                    | "0", and the line drawn at zero (R-CHART-12)                                                   | "0" with its line                                                  | n/a                                                                       |
| Failed or timed out            | "Couldn't load requests" and "Try again" in the plot. The other cards keep working             | "Not available" with a warning icon, never 0 and never a flat line | The same sentence and button in the list's place. Rows already shown stay |
| Stale                          | The last value turns muted and says "as of 23:41". The line ends there and the gap stays empty | The same words in the tooltip, and the value muted                 | "Updated 12 min ago" and "Refresh" above the rows                         |
| Paused by the person           | "Paused at 23:41" beside the time range, and Pause becomes "Resume"                            | As stale                                                           | n/a                                                                       |
| Filter finds nothing           | n/a                                                                                            | n/a                                                                | "Nothing matches" and "Clear filter"                                      |

- An empty page still has its hero: the sentence and its one action take the hero's place.
- A row whose state is unknown says "Unknown" in muted text with a grey dot. It's never "Running".
- When several cards fail for one reason, one alert says it once and the cards only say "Not available".

### Patterns

All five are drawn at 1440 on the C-1 grid, with invented data. Corners, shadows and buttons are placeholders: two other tasks decide those. No feature is meant to go away. Each pattern lists where today's controls and facts go, read from the screens and their source, and says what is new. If something isn't listed, it stays as it is.

Each drawing was checked against C-1 to C-12:

| Pattern         | First data                    | Hero                         | Numbers / shapes | Coloured |
| --------------- | ----------------------------- | ---------------------------- | ---------------- | -------- |
| Overview        | 80 px                         | The list, 8 columns          | 23 / 12          | 0.4%     |
| Resource detail | 120 px                        | Requests at 32, 8 columns    | 20 / 12          | 0.3%     |
| List and detail | 120 px                        | The chosen deploy, 7 columns | 11 / 9           | 0.8%     |
| Monitoring      | 188 px, with two rows of tabs | Requests at 32, 8 columns    | 32 / 19          | 0.9%     |
| Settings        | 120 px                        | None, by C-3                 | 0 / 0            | 0.2%     |

#### Overview

![Overview: an alert row, then projects that fold open to rows of apps in 8 columns, with CPU and recent builds in 4](assets/pattern-overview.svg)

This is today's list view with its faults fixed, in one container instead of five.

- Rows go from 28 to 32 px and names from 12 to 14. All 22 resources of our five sample projects then take about 924 px, against 908 today: the gaps between projects make room for the taller rows.
- Every row keeps a word beside its dot. "Running" and "Ready" are muted; "Crashing" and "Building" take their hue and more weight.
- The line, the CPU value and the age each get a column, so lines can be compared down the list. Databases get a line too, which they don't have today.
- CPU over all apps is a new, optional card. Its value is 20 px, since the list is the hero.
- On a phone a row is 44 px and keeps the dot, icon, name, word and age. Under the name, only a failing row shows its address. A project header takes two lines, the name and then owner and counts, so neither is cut. The side column goes underneath.

| Today                                  | In the pattern                                                                                                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cards and List switch                  | Same place, now with words. Cards stays a view of its own, and which one opens first is still the person's last choice                                         |
| Fold a project                         | The arrow on its 44 px header. What someone folded is remembered, as today                                                                                     |
| Project icon, name, owner, counts, age | On the header, in that order                                                                                                                                   |
| "1 failing", "All running"             | On the header, as the sum of rows that may be folded away                                                                                                      |
| Add to a project, open a project       | "New" and "Open" on the header, always visible. Today they're icons that show on hover                                                                         |
| App or database icon, address          | On the row. A database says its engine there instead of "app" or "0"                                                                                           |
| Needs attention                        | The alert row on top, with the cause and "Open logs". It's absent when nothing is wrong, and stays one row when [many apps fail](#many-results-and-many-items) |
| Recent builds                          | Side column, with the newest build and its phases first and a state word on every row                                                                          |
| Visit, Restart and the menu on a card  | Stay on cards. The list gains them too, in a "more" menu at the end of each row that is always visible                                                         |
| Search, New                            | Same place                                                                                                                                                     |

#### Resource detail

![Resource detail: name, state and address in one row, eight tabs, a request chart in 8 columns beside usage, then logs and pods](assets/pattern-detail.svg)

- Name, state and address share one row without a card. The first card starts at 120.
- Requests lead with a 32 px value. CPU, memory and errors support it at 17, each with a line, and with a meter when there's a limit.
- The log comes second. When the app is failing, the log and the chart change places.
- Pods are rows with two meters each, and a row opens the pod.
- Checks and deploys are new here, as strips. Healthy ticks are grey, and the words above say how many failed and when, so red is never alone.

| Today                                                                    | In the pattern                                                                                             |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Breadcrumb, state, Production, address with "+4", branch, commit, age    | The title row, which makes room as in [long names](#long-names)                                            |
| "Set up 2", Restart, Redeploy, the menu                                  | Right end of the title row                                                                                 |
| All eight tabs                                                           | Unchanged, in the same order                                                                               |
| CPU, memory, errors, Details, All errors                                 | The Usage card                                                                                             |
| Log: pod picker, Pause, Shell, display options, Full screen              | First header row of the log card                                                                           |
| Log: filter, "100 lines", filter options, Wrap, Copy, Download           | Second header row, with the number of lines inside the filter field                                        |
| Marks for warnings and errors beside the log's scroll bar                | Same place, not drawn                                                                                      |
| Pods, replica stepper                                                    | The Pods card                                                                                              |
| A pod's state, its version during a deploy, "Logs" on the pod being read | On its row. A failing pod says its reason in red, such as "Out of memory", and its restarts: "4×"          |
| Opening a pod: uptime, CPU, memory, restarts, last exit                  | The row opens the same sheet as today                                                                      |
| Logs, Before crash, Shell                                                | Buttons in that sheet                                                                                      |
| Copy pod name, Pod details, Delete pod                                   | The menu in that sheet                                                                                     |
| Announcements                                                            | One neutral row at the bottom with their number and "Show all". One that affects this app moves to the top |

#### List and detail

![List and detail: the live deploy with its actions, then seven two-line deploys in 5 columns, and the chosen one in 7 with its phases as one bar and its log](assets/pattern-list-detail.svg)

- Use it when people compare neighbours or step through them: deploys, job runs, errors, audit entries.
- Every row has a state word, "Live", "Done" or "Failed". "Done" is muted, "Live" is black and heavier, and only "Failed" has a colour.
- The bar at the right of each row is the duration, on one scale. The slow deploy is visible without reading a digit.
- Clone, install and build are one proportion bar. The failed part is red and says "Build failed".
- Under 1024 the list fills the page, and a row opens the detail as its own page.

| Today                                                     | In the pattern                                                                                                                                                              |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Filter by Deploys, Everything, Changes, Pods, Errors      | Above the list                                                                                                                                                              |
| Author, commit, branch, age                               | On the row. The commit still links to GitHub                                                                                                                                |
| Card for the current release                              | The first row, pinned above the others: the live deploy with its actions. While a new version builds or has failed, that one is pinned above it with its timer or its error |
| Verdict on a deploy, such as "Errors and speed unchanged" | In place of the commit on its row, red when it got worse, and in the detail                                                                                                 |
| "Copy a link to this deploy", for a deploy with a verdict | Pinned row and the detail's header                                                                                                                                          |
| Roll back                                                 | On the pinned row it goes to the previous release. In the detail of any older release it goes to that one. A failed build has none, as in the drawing                       |
| Logs of a deploy, Build logs                              | The detail shows them at once, and the button opens the full view                                                                                                           |
| Folded runs of the same kind, "Older"                     | Same place in the list, not drawn                                                                                                                                           |
| Webhooks, for apps from a Docker image                    | A card under the list and the detail, 12 columns wide                                                                                                                       |

#### Monitoring dashboard

![Monitoring: one row of controls, requests in 8 columns beside the error rate, response time beside the slowest and busiest routes, errors per route, and four folded groups](assets/pattern-monitoring.svg)

- Two levels: requests beside the error rate answer "is it fine", and the rows under them say where it isn't.
- All five groups stay. Four are drawn closed to fit the page; all start open, as today. A closed group sums itself up in one line, so nobody has to open it to see that it's fine.
- Requests are the hero at 32 px. Every other value is 20, in its own chart's header. There's no strip of values on top, because it would say each of them twice.
- Normal traffic is grey. Only 4xx and 5xx have a hue, and the legend names each with its value.
- "Routes throwing errors" gains a heat strip, which says when each route failed. Its share of failed requests stays at the right.
- One time range for the page and one shared cross-hair ([metrics.md](metrics.md)). Deploys are dotted lines across every chart.

**The chart-type control** is one quiet button in each chart's header, always visible, 28 px high. It says the current type and opens a menu with an icon and a word for each. One labelled button is quieter than the three icons there now, and nobody has to find it by hovering. On touch it's the same button with a 44 px target, and the menu opens as a sheet. Each chart keeps its own choice, as today.

| Today                                                                                                     | In the pattern                                                                                                           |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Metrics, Logs, Requests, Errors, Events                                                                   | Second row of tabs                                                                                                       |
| Total or By pod, time range with its steps, Zoom out, Pause, Copy link                                    | Same row, at the right                                                                                                   |
| Findings above the charts, with View deploy, Show, Copy link, dismiss                                     | One alert row under the controls, "3 findings" and "Show all" when there are more. Absent in the drawing                 |
| Traffic and errors: Requests, Error rate, Response time                                                   | 8, 4 and 4 columns                                                                                                       |
| Traffic and errors: Slowest routes, Busiest routes, Routes throwing errors, Most frequent errors          | 4, 4, 8 and 4 columns                                                                                                    |
| Resources: CPU, CPU throttling, Memory, Network, Pods by memory, Disk                                     | CPU, Memory and Network at 4 each, then CPU throttling, Pods by memory and Disk at 4 each                                |
| Pods: Restarts and out-of-memory kills, Waiting containers by reason, Pods not ready, Kubernetes warnings | Two rows of 6+6                                                                                                          |
| Logs: Error and warning lines, Latest errors                                                              | 4 and 8 columns. A row still opens the lines around it                                                                   |
| Deploys: Deploys, Build time, Queue wait, Where build time goes                                           | Two rows of 6+6                                                                                                          |
| Deploy marks, incident bands, drag to zoom                                                                | In every plot, as today                                                                                                  |
| Chart type per chart: lines, areas, stacked, bars or a ranked list, whichever it offers                   | The labelled button                                                                                                      |
| Info icon on each panel                                                                                   | Beside its title                                                                                                         |
| "Measured at Traefik"                                                                                     | Same place, at the right of the group title                                                                              |
| Table under each chart: now, average or total, minimum and maximum per series                             | "Now" goes in the legend. "Figures" opens the same table under the chart, and stays open once chosen. Nothing is removed |

"Figures" and the one-line summaries are new. Observe has no full-size view and no menu for notes, CSV, image or link; those exist only in the chart card of `packages/ui`. If Observe moves to that card, they come with it, but this pattern doesn't need them.

#### Settings

![Settings: a 3 column list of sections and a 7 column stack of grouped cards](assets/pattern-settings.svg)

- Sections at the left in 3 columns, groups in 7. The remaining 2 stay empty so that a label is never far from its control, the main complaint about Apple's System Settings.
- Rows of 56, label at the left, a control of 280 at the right. A setting shows what it affects when we know it.
- The app's title row and tabs stay on top, as on its other tabs. No identity card.
- On a phone the section list is its own page and controls go under their labels.

| Today                                                                                               | In the pattern                                                                                    |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Sections in groups: App, Reliability, Admin                                                         | The list at the left, with Notifications under Reliability when the app has it                    |
| Source with Change, and the image settings for apps from an image                                   | The first card                                                                                    |
| Build method, what was detected, the five fields                                                    | The second card                                                                                   |
| Discard and Save                                                                                    | The last row of the card they apply to                                                            |
| Builder, for apps from GitHub: Build from repository root, Fast builder                             | The third card. Persistent build cache and super builds join it for the people who see them today |
| Every other section: Resources, Storage, Health checks, Deploy behavior, Notifications, Danger zone | Its own cards in the same 7 columns                                                               |

### What to avoid

| Avoid                                                      | Because                                                                                                       | Rule      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------- |
| A header card, tabs, sub-tabs and a filter before any data | Whitespace is the most frequent complaint: 38 against 2 on Hacker News, 9 against 4 elsewhere                 | C-2       |
| Actions shown as an unlabelled icon, or only on hover      | 33 against 2. The seven in R-PICK-28 stay. A control that shows on hover must also show on focus and on touch | R-PICK-28 |
| Ranking by ever paler grey                                 | 19 against 0. Use size and weight first                                                                       | C-4       |
| Glass under data                                           | 19 against 6                                                                                                  | none new  |
| Changing the layout a little every month                   | 19 against 9. Move a screen once, whole                                                                       | none new  |
| Four equal tiles over a chart                              | The recognisable template, and it has no focal point                                                          | C-3, C-5  |
| Equal weight for everything                                | "uncurated density … everything screams at the same volume"                                                   | C-3       |
| Cards in cards                                             | 9 against 4                                                                                                   | C-5       |
| Large areas of green, healthy ticks included               | Healthy things shout, and the one red thing is lost                                                           | C-9       |
| A dot without a word                                       | Colour alone can't be read by everyone, and a word costs 50 px                                                | R-COLOR-6 |
| Smaller type to fit more                                   | No measured product does it. Lower the row instead                                                            | Density   |

### Current rules that would change

Nothing below has been changed. Each needs a yes before someone builds it. Every value above was compared with [DESIGN.md](../DESIGN.md) and [rules.md](../docs/rules.md); these are the ones that differ.

| Where                               | Today                                                                                  | Proposed                                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-TEXT-1, R-TEXT-2                  | 32 on top-level pages, 24 on details                                                   | 24 on every page. 32 is kept for the hero value                                                                                                               |
| R-TEXT-7                            | Code at 13/20                                                                          | Log lines at 12/18, as the log already draws them                                                                                                             |
| R-TEXT-12                           | At most 3 styles in one card                                                           | The same, with axis ticks and the hero value not counted                                                                                                      |
| R-MEASURE-3, R-LAYOUT-3             | Card padding 12                                                                        | 16 comfortable, 12 compact. Keeping 12 for both also works with every rule here                                                                               |
| R-CHART-14                          | Axis labels start at the card padding, 12                                              | They follow the padding, so 16 if the row above is accepted                                                                                                   |
| R-MEASURE-4, R-SPACE-3              | One set of row heights: 36, 40, 48, 56                                                 | A compact set beside it, and a new 32 px one-line row for apps and databases. Today's list view uses 28, which no rule allows                                 |
| R-MEASURE-8                         | Content 768 for settings, 1024 by default, 1344 for tables and logs                    | One grid up to 1344 for every page in the app. Settings use 10 of 12 columns, 917 at 1440. 768 stays for docs, running text and forms on their own. 1024 goes |
| R-MEASURE-10                        | Card grid that fills with 240 px columns                                               | Only for up to 8 units with a picture or a chart, and the Cards view of Your apps. Pages use the C-1 splits                                                   |
| R-GAP-12                            | 32 from page title to first content                                                    | 16                                                                                                                                                            |
| R-CHART-1, R-CHART-2, R-CHART-3     | Series take fixed colours in order, so a single series is blue, and CPU is always blue | A single series is neutral. A status series takes its status hue, or grey when normal. The order stays for two or more unlike series                          |
| R-CHART-15                          | Sparkline 24                                                                           | 24, and 16 inside a 32 px row. 160 and 280 stay                                                                                                               |
| The dashboard sample in `AGENTS.md` | Four equal metrics in one card, then a chart                                           | One chart that leads with its value at 32, beside a card of three values that each have a meter or a line. Agents copy this sample, so it matters most        |

These were compared and stay as they are: card titles at 15/20 (R-TEXT-5), a word with every state (R-COLOR-6), gaps of 16 and 24 (R-GAP-10, R-GAP-11), full-width dividers (R-MEASURE-15) and icon-only buttons (R-PICK-28).

Suggested order: the shared page header (C-2, C-11) first, since it fixes the most screens at once. Then the list view of Your apps, which is close already, then the grid (C-1), App overview and Observe, and compact mode last.

## Which screens break this

All shots are 1440 by 900 in the light theme, from orchard's mock data and the docs app on 2026-12-31. First data is how far the first row, chart or value sits from the top of the app. Numbers are values on the first screen, axis ticks and table cells included, ages and log lines left out; shapes are charts, meters, bars and strips. Counts on tabs are left out too. A row names C-2 above 160 px, or above 200 with a second row of tabs, and C-6 when it has more than three numbers per shape. Blue marks match the numbers below each picture. Clipping, depth and button alignment belong to two other tasks; they're listed here only where they break composition.

| Screen                                            | First data               | Numbers / shapes     | What breaks                                                                                                                        | Rules                               |
| ------------------------------------------------- | ------------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| App, Observe                                      | 318 px                   | 46 / 3               | Late start, no chart leads, value smaller than its title, 20 table figures under 2 charts                                          | C-2, C-3, C-4, C-6                  |
| Usage, and `/screens/usage`                       | 248 px, docs 260         | 12 / 9               | Late start, four equal tiles, no focal point, a card around the title, each share said twice                                       | C-1, C-2, C-3, C-5, C-8             |
| Your apps, Cards, and `/screens/your-apps`        | 104 px                   | 14 / 4               | Every project and app in a card, one failure stated three times, few shapes, a 32 px title                                         | C-1, C-5, C-6, C-8, C-11            |
| Your apps, List                                   | 104 px                   | 19 / 9               | Close to the target. Small names, no word on healthy rows, lines that don't line up, one failure stated three times, a 32 px title | C-1, C-7, C-8, C-9, C-11            |
| App, Overview, and `/screens/app`                 | 242 px, docs 255         | 10 / 4, plus the log | Late start, a healthy log is the focal point, the error rate has little weight, coloured news                                      | C-1, C-2, C-3, C-9                  |
| Database, Overview                                | 232 px                   | 10 / 7, plus the log | Late start, same focal point problem, disk use stated three ways                                                                   | C-1, C-2, C-3, C-8                  |
| Database, Observe                                 | 344 px                   | 39 / 6               | Late start, no chart leads, a wrapped header pushes one chart 32 px below its neighbours, tables repeat the header's value         | C-2, C-3, C-6, C-8, C-10            |
| Admin, Overview                                   | 360 px                   | 4 / 0                | Late start, four equal cards for four small numbers, a card around the title                                                       | C-1, C-2, C-3, C-5, C-6             |
| Jobs, and `/screens/jobs`                         | 88 px                    | 0 / 3                | A third title size, a second left edge, a card for every job, green ticks                                                          | C-1, C-5, C-9, C-11                 |
| Admin, Nodes                                      | 308 px                   | 34 / 14              | Closest to the target. Only the header and the section list's width break it                                                       | C-1, C-2                            |
| `/screens/members`                                | 328 px                   | 0 / 0                | Late start, and the last column is cut in the preview frame                                                                        | C-1, C-2, C-12                      |
| `/screens/database`                               | 260 px                   | 3 / 0, plus the log  | Header card, tabs and a filter row before the first line, the log leads while all is well, disk use as two bare numbers            | C-2, C-3, C-6, C-8                  |
| `/screens/logs`                                   | 278 px, two rows of tabs | 0 / 0, plus the log  | Header card, two rows of tabs and a filter row before the first line. The log leading is right here                                | C-2                                 |
| `/screens/job`                                    | 184 px                   | 0 / 0                | Late start, two half-width cards that hold one short line each, cards in a card, a 20 px title                                     | C-2, C-5, C-11                      |
| `/screens/project`                                | 360 px                   | 0 / 0                | A 248 px banner above the tabs, tabs cut at the edge, rows without activity, one failure stated three times, a 32 px title         | C-1, C-2, C-7, C-8, C-9, C-11, C-12 |
| `/screens/org-settings`, `/screens/user-settings` | 220 px                   | 2 / 0, 2 / 0         | A 96 px identity card repeated on every section, which causes the late start                                                       | C-1, C-2                            |
| `/screens/new-app`                                | 136 px                   | 0 / 0                | No identity card, but a 32 px title and its own side column                                                                        | C-1, C-11                           |

`/screens/sign-in` and `/screens/setup` hold one task each and have nothing to compose; the density rules don't apply to them.

The same three splits recur across screens. The side column starts at x = 1110 on Your apps and Project, at 988 on App, Database and Usage, and the settings column at 524. Moving between them, the right half of the page jumps by 122 px. One grid (C-1) fixes all of them at once.

### App, Observe

![App metrics with four marked problems](assets/orchard-app-metrics.webp)

1. Three stacked rows of controls: identity card, tabs, sub-tabs with the time range. The first chart starts at 318 px, 35% down the screen.
2. "12/s" is 13 px and its label "Requests" is 15 px. The answer is quieter than the question.
3. Average, minimum, maximum and now for four series are 16 figures, all visible by default. Show "now" in the legend and open the rest under the chart with a "Figures" button.
4. Three icons for the chart type repeat in every card header, louder than the value beside them. One quiet button that says "Area" does the same job and stays visible, on touch as well.

### Usage

![Usage with three marked problems](assets/orchard-usage.webp)

1. A 104 px card holds the word "Usage" and three counts. As a plain title row it takes 32.
2. CPU, memory, pods and services have the same size, weight and shape. CPU is the one that runs out first here, at 21%, but nothing says so. Each tile also says its share twice, as text and as a meter.
3. About 240 px stay empty while there's no line over time anywhere on the page.

`/screens/usage` was compared and shows the same faults 1 and 2: the 104 px title card and the four equal tiles. It has less empty space.

The "By project" bars are right: sorted, one hue, the name inside the bar.

### Your apps

![Your apps with three marked problems](assets/orchard-dashboard.webp)

Cards is the view that opens first.

1. Four closed projects take 392 px, and three of them say only "All running". As the 44 px headers of the list view they take 176.
2. Six bordered cards inside a bordered tray, 108 px each. The state word and the CPU line in their footers are right, and the list should have the word too.
3. "worker, Crashing" is on screen three times: here, in its card and on the project header. The card at the right adds neither the cause nor an action.

![The list view of Your apps with three marked problems](assets/orchard-dashboard-list.webp)

The list view does most of what this research asks for: projects fold, a project header takes 44 px, and a row has a state, a kind, a name, an address, a CPU line with its value and an age. All 22 resources of five open projects take 908 px, where Cards spends about 740 on six. Coloured pixels fall from 3.3% to 1.9%.

1. Names are 12 px, the same as everything beside them, and only a little darker. A database says "app" or "0" where an app has its address, which tells nobody anything.
2. A healthy row has a green dot and no word, against our own R-COLOR-6. Cards has the word.
3. The lines start at a different x in every row, because the columns for CPU and age aren't fixed. Databases have no line at all.

Not marked: rows stay 28 px on touch, below our 44. On a phone the owner and the counts are cut to a few letters. Visit, Restart and the menu exist only on cards.

![The docs copy of the same screen](assets/docs-your-apps.webp)

In the docs preview the tray falls to one column (1), so four resources fill the whole first screen.

### App, Overview

![App overview with three marked problems](assets/orchard-app-overview.webp)

1. The log is the biggest thing on the page, 664 by 443 px, while the app is healthy. It deserves that place when something is failing.
2. The error rate is the figure people open this page for, and it has the smallest card and no line.
3. Three announcements in amber, green and blue are the only large areas of colour. None is about this app, and green here means "news", not "healthy".

`/screens/app` was compared and shows fault 1: the healthy log is the biggest thing, under a header card that is just as tall. Its error rate does have a line and a card of normal height, and it has no announcements, so 2 and 3 are orchard's alone.

### Database

![Database overview with three marked problems](assets/orchard-db-overview.webp)

1. The log again. Checkpoint messages are the calmest content here and get the most room.
2. This list is the best pattern in orchard: label, one bold value, muted unit, line. It should be the model for the other screens and move to the top.
3. "4915 MB of data", "20GB disk" and "4.8 of 20.0 GB" are one fact in three units.

![Database metrics with two marked problems](assets/orchard-db-metrics.webp)

1. "5.53 GB of 20.00 GB · 28%" doesn't fit beside its title and wraps, so this chart starts 32 px below its two neighbours. "28% of 20 GB" fits.
2. A table with one row under every chart repeats the value in the header.

![Docs database screen with three marked problems](assets/docs-database.webp)

1. The header card and the tabs take 160 px before anything about the database's health.
2. "20GB disk" and "4915 MB of data" are one fact in two units, without a meter.
3. A row of nine controls comes before the first line.

`/screens/logs` shares 1 and 3, with a second row of tabs between them, so its card starts at 278.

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

`/screens/jobs` was compared and shows faults 1 and 2: a 20 px title, a left edge at 568 where Your apps and Project have 576, and three jobs in cards of 112 to 140 px. Its strips have green ticks for runs that went well, as orchard's do; C-9 makes them grey.

### Job

![Docs job screen with three marked problems](assets/docs-job.webp)

1. Back link, title, description and tabs are four rows before the first card. The title is 20 px.
2. Two half-width cards hold one short line each: the latest run and the next one. As two rows in one card they'd take the space of one, and the next run could sit in the title row.
3. Two steps are bordered cards inside a card. Rows with a number do the same.

### Project

![Docs project screen with three marked problems](assets/docs-project.webp)

1. A 248 px banner comes before the tabs, so the first app starts at 360. It's also the largest area of colour on the page, and it's decoration. The picture can stay as the project's icon in the title row.
2. The tabs don't fit: "Templates" is cut at the edge and scrolls sideways beside a search field that could be shorter.
3. "worker" is failing in the banner, in its row and here.

Six apps are rows here, not cards, which is right. None shows what it's doing, though (C-7).

### Settings and new app

![Docs organization settings with two marked problems](assets/docs-org-settings.webp)

1. A 96 px identity card is on top of every section, so the first setting starts at 220. Name and plan belong in the title row, and the rest on a section of its own.
2. The section list is 194 px wide and the settings 584. By C-1 they're 3 and 7 columns.

`/screens/user-settings` was compared and has the same card, size and columns.

![Docs new app screen with two marked problems](assets/docs-new-app.webp)

1. The title is 32 px, where 24 does.
2. The side column is 288 px, as on Your apps, not 4 columns. The form itself starts at 136, which is fine, and it has no identity card.

### Members

![Docs members screen with two marked problems](assets/docs-members.webp)

1. "Turn off access" is cut at the frame's edge at 1440. The table is 680 px wide in a 584 px card. Orchard's own page has room for it.
2. The title and its controls take two rows here and one in orchard.

## Couldn't check

- **Signed-in products.** No account was used for Linear, Vercel, Stripe, Datadog, Shopify, Jira Cloud, Railway, Render, Fly.io or Coolify. Some of the official pictures are old; Railway's service pages are from January 2025.
- **Not found at all**: grid columns for Linear, Vercel, Stripe and Datadog, a dense official screen from Carbon or Radix, and pictures of Fly.io's logs, deploys and settings.
- **Unknown scale**: Stocks, Xcode Cloud, Height and Fly.io's Postgres charts give ratios only.
- **Phone layouts of the products** weren't measured. What we say about phones is our own.
- **The five patterns are drawings.** Nobody has used them yet. Test the overview and the detail page with real data before building the rest. Whether databases can report CPU for a line in every row wasn't checked.
- **Opinion outside Hacker News is thin.** [What was tried](#not-read) lists each place.
