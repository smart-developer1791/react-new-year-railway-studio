<div align="center">

# 🚂 New Year Railway Studio

**Build a snowy model railway and send a New Year greeting down the line**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_2-30594E?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![MIT License](https://img.shields.io/badge/License-MIT-DDB383?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Highlights

- Lay straight rails, curves, switches, crossings, and stations on a 7 × 7 table. Place fir groves and cottages between them.
- Set a stopping order and customize the greetings, train colors, and speed. Run an end-to-end service or a repeating circuit.
- Check track connections before departure. Watch the locomotive and two coaches accelerate, follow curves, and dwell at each station.
- Orbit and zoom the miniature in 3D. A Canvas 2D plan keeps track building and rides available when WebGL 2 is unavailable.
- Export the ride as one JavaScript file with the miniature and route included. Save an editable project as JSON.

## 🛤️ Work at the track bench

1. Load **The Winter Line**, **Candlewood Branch**, or **North Star Circuit**. Choose **Blank board** to build a fresh layout.
2. Select a piece and rotate it before placing it on the board. The tile picker and **Place piece** provide keyboard access to the same tiles. **Inspect** selects a tile while keeping its piece in place. Drag the model or use **Turn** to change the view.
3. Use **Edit station** to change its name and arrival greeting. In **Timetable**, order the stops and add or remove calls. Use **Railway settings** for speed, colors, and a return circuit.
4. Turn on **Trace route** to see how the train will travel. The status shows disconnected ends separately from the service result. A terminating branch can have an open end.
5. Press **Depart** and watch the train make its calls. Pause, rewind, or select a station below the ride to preview its arrival. Undo and redo layout edits at the bench.

### Track connections

A switch joins one common end to either of its branches. A crossing keeps its two paths independent. The route follows the requested stop order and needs a continuous return in the same direction when the repeat option is enabled.

## 🧩 Add the ride to a website

Choose **Export ride → Download JS**, upload `new-year-railway.js`, and paste its snippet where the ride should appear.

```html
<div id="new-year-railway"></div>
<script defer src="/assets/new-year-railway.js"
  data-target="#new-year-railway"></script>
```

Set **Script path or URL** to the uploaded file and use a distinct ID for each ride. The widget includes its runtime and scene geometry. It uses Shadow DOM and fits the available width.

The host page can react to arrivals during playback. The event includes the station name, tile coordinate, and lap number.

```js
document.addEventListener('new-year-railway:arrival', ({ detail }) => {
  console.log(detail.station, detail.tile, detail.lap)
})
```

With a nonce-based Content Security Policy, set the nonce on the script tag to pass it to the widget stylesheet.

## 🧪 Test the integration

- **Test embed** runs the current ride on a plain HTML page inside the editor. Try the narrow container, the page controls, and a station arrival.
- **Download test HTML** saves an offline copy with the script included. Open the file directly in a browser.
- Visit `/embed-demo.html` on the dev server or deployed site to try the default winter line on a standalone HTML page.
- Run `npm test` to check switches, crossings, route continuity, station dwell, JSON round-tripping, and embed markup.

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Studio | React 19, TypeScript 5.9, Lucide React, CSS |
| Rail planner | Directed tile ports and breadth-first route search |
| Ride | Arc-length sampling and station dwell intervals |
| Miniature | Three.js r187, WebGL 2, instanced scenery and cached static shadows |
| Fallback | Canvas 2D plan |
| Widget | Standalone JavaScript, Shadow DOM |
| Projects | Versioned JSON and browser localStorage |
| Build and tests | Vite 8, Node.js 24.14.0, Node.js test runner |
| Hosting | Netlify or Cloudflare Pages |

## 🧱 Architecture

Route search tracks the port the train entered and the next required stop. The resulting path supplies sampled track distance to the timetable. The renderer positions each coach separately along this path so the consist follows the bends. At a terminal departure, the visible coaches use the rail available behind the locomotive. The clock advances during playback, with scheduled station dwell and departure ramps.

The 3D renderer batches static parts with instancing, retains the track geometry between edits, and updates cast shadows after a layout change. The same itinerary drives the 3D stage and the 2D plan. The miniature’s trains, stations, trees, and top-surface texture are generated by the application. [Three.js](https://threejs.org/)

```text
react-new-year-railway-studio/
├── public/
│   ├── embed-demo.html
│   └── fonts/
├── src/
│   ├── rail/              # Tile ports, route search, and ride clock
│   ├── scene/             # Miniature, plan and interaction
│   ├── runtime/           # Shared ride widget and standalone entry
│   ├── studio/            # Editing history, project files and export
│   ├── ui/                # Placement tools and dialogs
│   ├── App.tsx
│   └── index.css
├── tests/
├── netlify.toml
├── wrangler.jsonc
└── vite.config.ts
```

## 🚀 Local Development

Use the Node.js version in [.node-version](.node-version).

```bash
npm ci
npm run dev
```

`npm run build` checks TypeScript and generates `dist/`, including the studio, demo page, and standalone script. `npm run preview` serves the production output.

## 🌐 Deployment

### Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start)

Import the GitHub repository and select the production branch.

| Netlify setting | Value |
| --- | --- |
| Base directory | Leave blank for a standalone repository. Set `react-new-year-railway-studio` for a nested project. |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Node.js | `24.14.0` from `.node-version` |

The repository includes [netlify.toml](netlify.toml). [Netlify Vite guide](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/)

### Cloudflare Pages

[![Deploy to Cloudflare Pages](https://img.shields.io/badge/Deploy_to_Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://dash.cloudflare.com/?to=/:account/workers-and-pages)

Choose **Create application** → **Continue to Pages** → **Import an existing Git repository**, then select the repository and production branch.

| Pages setting | Value |
| --- | --- |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | Leave blank for a standalone repository. Set `react-new-year-railway-studio` for a nested project. |

Choose **Save and Deploy**. The output directory is also configured in [wrangler.jsonc](wrangler.jsonc). [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)

## 📄 License

The code is [MIT](LICENSE). Dependency notices ship with the build and the standalone widget carries the Three.js notice. [Inter license](public/fonts/Inter-LICENSE)
