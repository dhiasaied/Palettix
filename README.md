# Palettix

![Palettix home page, a 3D paint palette that opens eight products](covers/index.webp)

## Table of Contents

- [Project Name](#project-name)
- [Overview](#overview)
- [Project Objectives](#project-objectives)
- [Features](#features)
- [Technologies Used](#technologies-used)
- [UI/UX Design](#uiux-design)
- [Project Architecture](#project-architecture)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Screenshots & Preview](#screenshots--preview)
- [Video Presentation](#video-presentation)
- [Performance & Optimization](#performance--optimization)
- [Responsive Design](#responsive-design)
- [Security](#security)
- [Future Improvements](#future-improvements)
- [Author](#author)
- [License](#license)

## Project Name

**Palettix**, a collection of eight working interface concepts. The package name is `palettix`.

## Overview

Palettix is a static website that brings together eight interactive interfaces, each designed as if for a different company. The home page is a 3D artist's paint palette. Every spoonful of paint is a real link to one product.

| Paint | Product | Purpose |
| --- | --- | --- |
| Blue | **Handspoke** | Medical visits in sign language, with an interpreter who stays in view |
| Teal | **Craquel** | Condition reports for paintings on loan, before and after each journey |
| Green | **Holdpoint** | Human approval for what AI agents want to pay, delete or send |
| Red | **Promptside** | A stage manager's desk for calling a live show in the dark |
| Orange | **Candlelist** | The paperwork after a death, reduced to what matters now |
| Yellow | **Reluma** | Restoring power to an island after a blackout, one safe step at a time |
| Pink | **Afterlabel** | A digital passport for a jacket, for those who wear, mend, recycle and make it |
| Purple | **Closepass** | Decisions about satellites that pass too close to each other |

All companies, people and figures are fictional. The products run on sample data in the browser and are not connected to real services.

## Project Objectives

- Show eight distinct design identities in one collection, without a shared visual template.
- Build each concept as a usable interface rather than a static mockup.
- Use 3D only where it helps someone understand or decide.
- Treat accessibility, keyboard use and small screens as part of the design.
- Keep the site free of any backend, so it opens directly from disk or from any static host.

## Features

### Home page

- 3D palette with a thumb hole, a wooden board and eight glossy paints, rendered with Three.js
- Paint that rises on hover or keyboard focus, with a short description of the product
- A paint flood transition before the chosen product opens
- A full list of products with covers below the palette, which also serves browsers without WebGL

### Products

| Product | Main interactions |
| --- | --- |
| Holdpoint | Risk levels, evidence, a check question, a guarded 3D lever, undo for reversible decisions, agent spending limits, CSV export |
| Handspoke | Language and caption choices, plain wording on request, a 3D body map, visit summary as a text file, emergency screen |
| Afterlabel | A 3D jacket that separates into pattern pieces, repair guide, recycling checklist, missing supplier data, three brand themes |
| Reluma | A 3D island, predicted frequency for each step, trips caused by unsafe choices, alarms grouped by cause, handover note |
| Candlelist | Three tasks for today, editable letters in two tones, family papers, shared tasks, evening and daylight themes, a pause screen |
| Promptside | Ten playable cues, stand by and GO controls, a 3D stage preview, show hold, checks before the show, timed report |
| Closepass | A 3D encounter and whole orbit view, collision odds with uncertainty, avoidance options, operator agreement, decision log |
| Craquel | A movable lamp over painted relief, daylight and ultraviolet views, damage layers, before and after slider, signed report with print layout |

## Technologies Used

| Technology | Version | Role |
| --- | --- | --- |
| HTML5 and CSS3 | | Page structure, layout, themes and transitions |
| JavaScript (ES modules) | ES2022 target | Interface logic, without a UI framework |
| [Three.js](https://threejs.org/) | 0.180.0 | 3D scenes on the home page and in seven products |
| GLSL | | Custom lighting shader in Craquel |
| [esbuild](https://esbuild.github.io/) | 0.28.2 | Bundling and minification |
| [topojson-client](https://github.com/topojson/topojson-client) and [world-atlas](https://github.com/topojson/world-atlas) | 3.1.0 and 2.0.2 | Coastlines on the Closepass globe |
| [Fontsource](https://fontsource.org/) | | Source of the WOFF2 fonts stored in `fonts/` |
| Python, NumPy, SciPy and OpenCV | | Optional scripts that paint the Craquel still life and prepare covers |
| Playwright | | Optional browser checks in `js/test/` |

## UI/UX Design

**One home, eight identities.** The palette is white, quiet and physical, so color belongs to the products. Each product then defines its own palette, typography, layout and navigation in its own stylesheet.

| Product | Visual direction |
| --- | --- |
| Holdpoint | Pale enamel green and near black, with red kept for irreversible actions |
| Handspoke | Sky blue, blush and deep cocoa with large rounded type |
| Afterlabel | Fashion label typography with three interchangeable brand themes |
| Reluma | Dark and neutral, where warm light means power and coral means danger |
| Candlelist | Warm brown, cream and a single amber flame, with no 3D by choice |
| Promptside | Black and red for eyes adapted to the dark, green for ready |
| Closepass | A printed nautical chart with dark ink and magenta |
| Craquel | Gallery green walls and cream museum labels |

**Accessibility**

- Skip links, visible focus styles, native controls and live status messages
- Keyboard control for key interactions such as the Holdpoint lever, the Promptside cues and the Craquel lamp
- Reduced motion support through `prefers-reduced-motion`
- Lists or buttons that offer the main 3D choices outside the 3D view
- Automated checks for text contrast, target size, control names and horizontal overflow in `js/test/audit.js`

The interfaces have not been tested with a screen reader or in formal user research.

## Project Architecture

The site is a set of static pages. Each page loads the shared reset, its own stylesheet and a single bundled script.

```mermaid
flowchart LR
  A[index.html<br>3D palette] --> B[Eight product pages]
  S[js/src/*.js] -->|esbuild| J[js/*.js]
  L[lib.js<br>shared behavior] --> S
  T[stage.js<br>Three.js stage] --> S
  W[art/*.webp] -->|inlined| J
  J --> A
  J --> B
  C[css/base.css<br>and page stylesheet] --> A
  C --> B
```

| Layer | Responsibility |
| --- | --- |
| `js/src/lib.js` | View routing by URL hash, choice groups, status messages, file downloads, HTML escaping |
| `js/src/stage.js` | Three.js renderer, camera, picking, keyboard orbit, rendering on demand, WebGL fallback |
| `js/src/<page>.js` | Content, state and behavior of one page |
| `css/base.css` | Reset and accessibility rules only |
| `css/<page>.css` | The complete visual identity of one page |

## Installation

The bundles are included, so nothing needs to be installed to view the site. To edit the source, you need [Node.js](https://nodejs.org/) 18 or later.

```bash
cd Palettix
npm install --prefix JSON
```

The optional Python scripts need these packages:

```bash
pip install numpy scipy opencv-python
```

## Getting Started

**Open the site.** Double click `index.html`, or serve the folder:

```bash
python -m http.server 5201
```

Then visit `http://localhost:5201`.

**Rebuild the scripts** after any change in `js/src/`:

```bash
npm run build --prefix JSON
```

Stylesheets and HTML files are used as they are and need no build step.

**Repaint the Craquel textures** (optional, run from the project root, then rebuild):

```bash
python art/paint.py
```

## Project Structure

```text
Palettix/
├── index.html            Home page with the 3D palette
├── afterlabel/           One folder per product,
├── candlelist/           each with its index.html
├── closepass/
├── craquel/
├── handspoke/
├── holdpoint/
├── promptside/
├── reluma/
├── css/
│   ├── base.css          Shared reset and accessibility rules
│   ├── index.css         Home page
│   └── <product>.css     One stylesheet per product
├── js/
│   ├── index.js          Bundled script of the home page
│   ├── <product>.js      Bundled script of each product
│   ├── build.mjs         esbuild configuration
│   ├── src/              Source modules
│   └── test/             Playwright scripts
├── art/                  Craquel textures and Python scripts
├── covers/               Preview images
├── fonts/                Local WOFF2 fonts
├── JSON/
│   ├── package.json      Build command and dependencies
│   └── package-lock.json Locked dependency versions
└── README.md
```

## Configuration

No environment variables, API keys or accounts are required.

| What to change | Where |
| --- | --- |
| Bundling options, output folder, language target | `js/build.mjs` |
| Build command and dependencies | `JSON/package.json` |
| Paint colors and positions on the palette | `WELLS` in `js/src/index.js` |
| Matching accent colors on the home page | `--paint` values in `css/index.css` |
| Colors and fonts of a product | The top of its file in `css/` |
| Sample data of a product | The constants in its file in `js/src/` |

Every JavaScript file placed in `js/src/` becomes a page bundle, except `lib.js` and `stage.js`, which are shared. The test scripts expect the site at `http://localhost:5201`.

## Screenshots & Preview

| Handspoke | Craquel |
| --- | --- |
| ![Handspoke preferences with a drawn interpreter](covers/handspoke.webp) | ![Craquel still life under raking light](covers/craquel.webp) |

| Holdpoint | Promptside |
| --- | --- |
| ![Holdpoint payment request beside a guarded lever](covers/holdpoint.webp) | ![Promptside script and stage in red light](covers/promptside.webp) |

| Candlelist | Reluma |
| --- | --- |
| ![Candlelist tasks for today beside a candle](covers/candlelist.webp) | ![Reluma island made of hexagons during a blackout](covers/reluma.webp) |

| Afterlabel | Closepass |
| --- | --- |
| ![Afterlabel 3D jacket beside its passport](covers/afterlabel.webp) | ![Closepass satellite encounter with collision odds](covers/closepass.webp) |

## Video Presentation

No video presentation is available for this project yet.

## Performance & Optimization

- **Rendering on demand.** The shared 3D stage draws a frame only when something moves, and stops when it is out of view or the tab is hidden.
- **Limited pixel ratio.** 3D rendering is capped at a device pixel ratio of 1.75.
- **One script per page.** Each page loads only its own minified bundle, from about 13 KB for Candlelist to 1.9 MB for Craquel, which includes its painting textures. The other pages are between 0.7 and 0.8 MB before compression.
- **Light assets.** Fonts are local WOFF2 files, and images are in WebP format.
- **Lazy covers.** Images in the home page list load as they approach the screen.

Each 3D page includes its own copy of Three.js. This keeps pages independent and allows them to open directly from disk, at the cost of a library that is not shared in the browser cache.

## Responsive Design

Layouts are built with CSS Grid, Flexbox, `clamp()` and breakpoints chosen for each product rather than one shared set. The automated audit checks every view at 1440, 1024, 820 and 360 pixels wide for horizontal overflow.

On the home page, the palette scales with the window and the product links follow the paint. On phones the spoonfuls become smaller to leave space for their names, and the product list becomes a single column. These checks run in an emulated browser, not on physical devices.

## Security

- The site is static. It has no server code, database, login or payment.
- It makes no calls to external services and loads no third party scripts, fonts or analytics.
- It does not use cookies or browser storage, so entered information disappears when the page is reloaded.
- In Candlelist, the document picker uses only the name of a chosen file. The file is neither read nor uploaded.
- Free text such as names and letters is escaped before it is inserted as HTML. The Reluma initials field is limited to four characters instead.

When publishing the site, HTTPS and security headers such as a Content Security Policy should be set on the hosting platform.

## Future Improvements

- Test the interfaces with screen readers and on physical phones.
- Review Handspoke with Deaf patients and professional interpreters, and replace the drawn figures with real video.
- Share Three.js between pages when the site is served over HTTP, to reduce repeated downloads.
- Run the browser checks automatically on each change.
- Record a video presentation.

## Author

Dhia Eddine Saied - Full Stack Developer and UI/UX Designer

* GitHub: [@dhiasaied](https://github.com/dhiasaied)
* LinkedIn: [saied-dhia](https://www.linkedin.com/in/saied-dhia)
* TikTok: [@devdhia](https://www.tiktok.com/@devdhia)

## License

© Dhia Eddine Saied — All Rights Reserved.
