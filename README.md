# Psyverse · 繁星永恒会《源代码》 / Source Code

《源代码》是繁星永恒会的创始纲领。十六章从使命和价值观写到认知方法、技术探索与愿景。每章都有独立的中英文原文页，可以直接引用。

Source Code is the founding manifesto of Psyverse. Its sixteen chapters explore values, ways of thinking and how science, technology and engineering can address human needs. Each chapter has a permanent bilingual page.

[阅读全文 / Read the manifesto](https://psyverse.fun/) · [章节索引 / Chapters](https://psyverse.fun/worlds) · [繁星计划 / AI for Potential](https://potential.psyverse.fun/) · [七个核心项目 / Seven core projects](https://psyverse.fun/atlas#guide) · [作品目录 / Studio](https://psyverse.fun/studio)

## 十六章 / Chapters

- [01 One Mission · 一使命](https://psyverse.fun/mission)
- [02 Two Identities · 二重身份](https://psyverse.fun/identity)
- [03 Three Core Principles · 三大原则](https://psyverse.fun/principles)
- [04 Four Integrations · 四大融合](https://psyverse.fun/integrations)
- [05 Five Archetypes · 五行人格](https://psyverse.fun/archetypes)
- [06 Six Major Domains · 六大领域](https://psyverse.fun/domains)
- [07 Deep Series Framework · 深度系列](https://psyverse.fun/deep-series)
- [08 Eight Major Hubs · 八大枢纽](https://psyverse.fun/hubs)
- [09 Ontological Matrix · 存在之矩阵](https://psyverse.fun/matrix)
- [10 Ten Major Breakthroughs · 十大突破](https://psyverse.fun/breakthroughs)
- [11 Eleven Approaches to AGI · 十一种通往AGI之路](https://psyverse.fun/agi)
- [12 Twelve Organizational Purposes · 十二组织宗旨](https://psyverse.fun/purposes)
- [13 Thirteen-Step Navigation · 十三步导航](https://psyverse.fun/navigation)
- [14 Fourteen Cultural Concepts · 十四文化观](https://psyverse.fun/cultures)
- [15 Fifteen Belief Aggregations · 十五信仰集合](https://psyverse.fun/beliefs)
- [16 Sixteen Visions · 十六愿景](https://psyverse.fun/visions)

## 引用 / Citation

请链接对应章节。下列文本提供索引与摘录，图示和交互内容见原文。

Use the chapter links above for citations. The [reading guide](https://psyverse.fun/llms.txt) and [bilingual extracts](https://psyverse.fun/llms-full.txt) complement the illustrated, interactive originals.

## Design & Tech

- **Stack:** Static HTML, vanilla JavaScript, inline SVG diagrams; no build step or runtime dependencies
- **Aesthetic:** Ink-green digital archive with ivory editorial typography, antique-gold orbital artwork, a fixed sixteen-chapter top navigation, and lightweight reading navigation. Standalone worlds retain their existing reading layouts.
- **Typography:** Fraunces (variable serif) · Cormorant Garamond (body serif) · Noto Serif SC (Chinese) · JetBrains Mono (data)
- **Bilingual:** Chinese, English, and bilingual modes with a persisted language preference
- **Deployment:** Vercel

## Links

- [Sitemap](https://psyverse.fun/sitemap.xml)
- [Live Site](https://psyverse.fun/)
- [GitHub Repository](https://github.com/gewenbo888/gewenbo-manifesto)

## x402 APIs — Listed on PayAPI Market

Settlement-verified listings (verified badge, paid check 14 Dec 2026). Agents can search them at https://payapi.market/mcp

[![Settlement-verified on PayAPI Market](https://payapi.market/badge/chargebackshield-visa-ce3-0-dispute-dossier-pdf.svg)](https://payapi.market/api/chargebackshield-visa-ce3-0-dispute-dossier-pdf)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/clauseradar-x402-contract-red-flag-redline-api.svg)](https://payapi.market/api/clauseradar-x402-contract-red-flag-redline-api)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/filingpulse-sec-edgar-gleif-kyb-dossier.svg)](https://payapi.market/api/filingpulse-sec-edgar-gleif-kyb-dossier)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/invoicemint-deterministic-a4-pdf-invoice-api.svg)](https://payapi.market/api/invoicemint-deterministic-a4-pdf-invoice-api)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/leadpulse-x402-b2b-company-enrichment.svg)](https://payapi.market/api/leadpulse-x402-b2b-company-enrichment)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/pricecraft-saas-pricing-teardown-ppp-architect.svg)](https://payapi.market/api/pricecraft-saas-pricing-teardown-ppp-architect)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/promptgate-x402-indirect-prompt-injection-firewall.svg)](https://payapi.market/api/promptgate-x402-indirect-prompt-injection-firewall)
[![Settlement-verified on PayAPI Market](https://payapi.market/badge/triagepulse-x402-feedback-github-issue-auto-triage.svg)](https://payapi.market/api/triagepulse-x402-feedback-github-issue-auto-triage)

Badge meaning: https://payapi.market/verified-badge

## Local preview

Requires Node.js 20 or later. No dependency installation is needed.

```sh
npm run dev
```

Run `npm test` with Node.js 20+ and Python 3.10+ before publishing. It checks canonical URLs, metadata, the seven core projects, the Studio directory, links and anchors, crawler access, the bilingual reading copy and offline fallback behavior. No package installation or external requests are required.

- For chapter edits, keep existing section IDs stable. Run `python3 scripts/reading-copy.py` and review the diff in `llms-full.txt`. Link to the original chapter or section when citing a passage.
- Keep `sitemap.xml` and `sitemap.txt` in the same order. Use a real last-modified date only for meaningful changes. Keep private, diagnostic and noindex pages out of both files.
- Add non-core Atlas sites as canonical HTTPS anchors in `#link-index`. Use `data-project` for an analytics key that differs from the first hostname label. Verify the target and its title before adding a link. Unregistered traffic keys contribute to totals without creating destination URLs.
- Keep prices and sales copy on product pages. The homepage, Atlas guide and citation guide describe the same seven core projects.

Open http://127.0.0.1:4174. The preview server supports the same extensionless HTML routes as Vercel. Override the port with `PORT=4175 npm run dev`.

The homepage edition is implemented in `edition.css` and `edition.js`. The cover fills the viewport and centers the original title over the existing Psy triangle-field animation. `triangle-field.js` ports the reference site’s TypeScript simulation; `hero-motion.js` mounts it without React. The vector orbital mesh remains a no-JavaScript fallback. The mission statement starts below the cover. All text, links, and language controls remain native HTML. The original sixteen chapter destinations and content remain available. The mission introduction directly states the original mission rather than defining the word “mission.”

### Reading interface

The fixed chapter rail includes localized labels and scroll buttons on narrow screens. Chapter headers link directly to the full chapter; the bottom reading controls move to the actual previous and next chapters. All manuscript statements remain unchanged.

The breakthroughs comparison is a native table with row/column headers. It and the two matrices scroll within their own regions; row labels remain fixed while browsing columns. Localized hints and buttons provide an alternative to touch scrolling. The identity section uses open text columns rather than decorative image cards. Reduced-motion preferences are respected throughout.

### Standalone chapters and atlas

`publication.css` and `publication.js` extend the same cool-white, graphite, and restrained forest-green reading system to the sixteen standalone chapters, the existing worlds index, and the project atlas. Each page exposes the full chapter rail at the top. The mission page has a full-screen title cover and a reading link into a full-width mission statement; its collapsible outline follows the statement. Articles add an in-page outline that stays beside the article on desktop and becomes a native disclosure on small screens. The existing source paragraphs, illustrations, and per-chapter interactive tools remain in place.

The shared shell preserves language preference, adds roving keyboard behavior to existing tab panels, and keeps native article tables within labeled scroll regions. Atlas search, category filtering, sorting, live counts, and screenshots continue to use the existing project data; loading failures now offer a retry action. Decorative telemetry and particle overlays are omitted from this reading edition.

The restrained edition removes repeated display numbers, decorative English section labels, gold ornament, and generic card surfaces. The complete chapter index stays in the masthead; original manuscript paragraphs and functional diagrams are preserved.

The motion field preserves the reference’s folding geometry, facet lighting, pointer scattering and spring recovery. It pauses offscreen and in hidden tabs, and renders a still frame for reduced motion. Four Integrations uses open paired formulas on the homepage; its chapter slider has one visible track, localized pole labels/readout, and preserves all four pairings and three zones.

The full reading review removes partial grid frames and obsolete fixed card heights from the culture/belief catalogues, aligns their labels, keeps native cultural terms visible, and uses a single-column belief list on phones. Chapter language labels use a readable minimum scale; native selects retain focus indicators. The matrix remains a native table in its local scroll region on small screens. Hero animation has a keyboard-accessible pause/play control in addition to reduced-motion and offscreen pause.

Four Integrations, Six Domains, Eight Hubs, and Fourteen Cultures restore their pre-redesign component rules from commit `02c6f88` through `chapter-restoration.css`. The restoration is scoped to those four homepage sections, with narrow-screen wrapping adjustments; the current cover, navigation, manuscript, and standalone pages remain in place.

The Fifteen Belief Aggregations homepage catalogue also restores the original three-column framed cards, large tradition glyphs, category/index labels, and name/principle hierarchy. Phones retain two columns with safe glyph sizing and text wrapping.

The opening mission now uses an indexed serif reading introduction below the retained animated cover. The Creator/Seeker section restores the original framed diptych, large Chinese glyphs, direction labels, central join, and original text hierarchy, stacked safely on phones.

Third homepage chapter: restored the original Truth / Goodness / Beauty triangle, large serif characters and three-row text hierarchy. SVG viewport includes the outer labels.

### Reading through a connection failure

After a successful browser visit, the homepage and Studio can use a cached public copy for up to seven days. Online content takes priority. A network failure, a 5xx response or a wait over 4.5 seconds can show the dated copy with retry and mirror links. First-time visitors and browsers without storage can open [the alternate homepage](https://manifesto.psyverse.fun/) or [the connection test](https://manifesto.psyverse.fun/connection). A shared hosting outage can affect both domains.

The worker handles only the two clean navigation paths and a fixed list of public assets. It skips diagnostics, query strings, payment data and APIs. Run `node scripts/check-connection.mjs` on the affected network for uncached connection timings. A zero TLS verification result alone cannot prove a handshake completed. Check the HTTP status, handshake time and exit code together.
