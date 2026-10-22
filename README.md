# Crystal Lagoons Frontend

Frontend SCADA para monitoreo de lagunas Crystal con React, Vite y TypeScript.

## Estado Actual

- Autenticacion por JWT contra `POST /api/auth/login`.
- Modulos por producto: `/crystal/*` y `/small/*`.
- Selector de lagunas desde `GET /api/{product}/lagoons`, filtrado por `enable`, `can_view` y `product_type`.
- Vista SCADA por laguna en `/{product}/lagoon/:lagoonId`.
- Compatibilidad legacy Crystal en `/lagoon/:lagoonId`.
- Escenas SCADA locales desde `src/assets/positions/*.json`.
- SVGs React descubiertos desde `src/svg/*.tsx`.
- Realtime por `WS /ws/{product}/{lagoon_id}`.
- Historico por `GET /api/{product}/history`.
- Eventos de pumps por `GET /api/{product}/lagoons/{lagoon_id}/pump-events/last-3`.
- Configuracion de umbrales PT/FIT por `GET/PUT /api/alarms/{lagoon_id}/thresholds/pt-fit`.
- SmallLagoons incluye `small_sim`, `small_layout_1`, overlays de imagen y `lagoon_metrics_overlay`.

## Stack

- React 19
- Vite 7
- TypeScript 5
- TailwindCSS 4
- MUI 7
- ApexCharts
- Axios

## Quick Start

```powershell
npm install
npm run dev
```

Build:

```powershell
npm run build
```

## Node.js and frontend security baseline

- Required Node.js: `24.22.1 LTS` (the accepted range is `>=24.22.1 <25`).
- Required npm major version: `11` (Node.js 24.22.1 includes `npm@11.19.1`).
- The project is a static Vite build. IIS serves the contents of `dist`; Node.js
  is not a production service and does not need to remain running after the
  build is published.
- Vite is pinned to the compatible `^7.3.7` patch line. Axios now requires
  `^1.20.0` and React Router DOM requires `^7.18.4`; the lockfile also includes
  patched transitive dependencies. React remains on the existing React 19
  major line.
- Flowbite React and `deepmerge-ts` are not dependencies of this project.

### Windows build validation

Use an elevated shell only when the IIS publication directory requires it.
This command sequence does not restart IIS, FastAPI, or collector services.

```powershell
cd C:\WebCrystalScada\crystal-frontend
node -v # must report 24.22.1
npm -v  # must report an npm 11 release
npm ci --offline=false
npm audit --offline=false
npm run lint
npm test
npm run build
```

The server's npm configuration currently has `offline=true`, so the explicit
flag is required for a live security audit and for fetching uncached packages.
`run-frontend-crystal.bat` uses `npm ci` so development installs remain
reproducible from `package-lock.json` when the packages are cached.

### IIS deployment and rollback

The deployed site is static and is currently configured to serve from
`C:\inetpub\wwwroot\CrystalScada`. Build and validate `dist` first, then copy
the current published directory to a timestamped backup outside the site root.
Copy the new `dist` contents into the existing site directory while preserving
the IIS site and binding configuration. Validate login, a SCADA map, historical
ApexCharts data, pump/sensor/KPI state updates, REST calls, and the WebSocket
connection before considering the release complete.

If validation fails, restore the saved static files to the same IIS physical
path. No FastAPI, collector, PLC, database, API, or WebSocket configuration
change is part of this frontend rollback. See `docs/HTTPS_IIS.md` for the
existing IIS and TLS configuration.

### Security validation record

- Online `npm audit --offline=false` found 14 vulnerable packages before the
  compatible dependency updates (11 high, 2 moderate, 1 low) and zero afterward.
- `npm ci --offline=false` completed on Node.js 24.22.1 / npm 11.19.1; the
  patched dependencies are installed locally.
- `npm test`: 15 passed. `npm run build`: passed on Node.js 24.22.1, with the
  existing large-chunk warning. `npm run lint`: 3 errors and 1 warning in
  existing application code. A separate TypeScript check also finds existing
  application and SVG typing errors. Neither lint nor TypeScript is part of the
  Vite build script.
- No `npm audit fix --force` was used.
- This server was upgraded from Node.js 24.14.0 / npm 11.9.0 to Node.js
  24.22.1 / npm 11.19.1 using the official x64 MSI after SHA-256 and
  Authenticode verification. No reboot or backend/collector service restart
  was required.
- Live browser checks for SCADA maps, ApexCharts, REST, WebSocket, console
  errors, and performance remain pending before any production publication.

## Rutas de la App

- `/login`
- `/dashboard`
- `/crystal/dashboard`
- `/crystal/lagoon/:lagoonId`
- `/small/dashboard`
- `/small/lagoon/:lagoonId`
- `/lagoon/:lagoonId` legacy Crystal

## Variables de Entorno

- `VITE_API_HTTP`
- `VITE_API_WS`
- `VITE_SCADA_WS_URL`
- `VITE_BACKEND_WS_PORT`
- `VITE_USE_DIRECT_BACKEND`
- `VITE_DIRECT_BACKEND_ORIGIN`
- `VITE_FORCE_SAME_ORIGIN`
- `VITE_API_PREFIX`
- `VITE_PRODUCT_TYPE`
- `VITE_DEV_RUNTIME_MODE`
- `VITE_IIS_HMR`
- `VITE_DEV_BACKEND_HTTP_TARGET`
- `VITE_DEV_BACKEND_WS_TARGET`

Por defecto REST usa rutas browser-relative bajo `/api`. Vite o IIS deben reenviar `/api/*` al backend real.

## Estructura Importante

- `src/App.tsx`: routing, providers y refresh horario.
- `src/pages/lagoonsView.tsx`: shell principal.
- `src/components/lagoonContainer.tsx`: compone mapa SCADA, pumps e historico.
- `src/assets/positions/*.json`: escenas por laguna, fuente actual de posiciones, tags, labels y `svg_target`.
- `src/lagoons/img/*`: assets de imagen usados por `images[]`.
- `src/scada/lagoonSceneBundle.ts`: carga y normaliza escenas locales.
- `src/scada/lagoonScadaMaps.ts`: resuelve mapas embebidos, manifest externos y legacy `/scada/maps`.
- `src/hooks/useScadaMapBundle.ts`: carga el bundle de mapas de la laguna.
- `src/hooks/useScadaRealtime.ts`: WebSocket, snapshot, reconexion y salud realtime.
- `src/hooks/useHistory.ts`: historico.
- `src/hooks/useAlarmThresholds.ts`: umbrales PT/FIT.
- `src/scada/svgRegistry.ts`: layouts SVG soportados.
- `src/svg/*`: SVG React por layout.
- `src/modules/shared/product/*`: configuracion Crystal/Small, theme y guards.

## Flujo SCADA Actual

```text
Browser
  -> /{product}/lagoon/:lagoonId
  -> ProductProvider + ProductGuard
  -> LagoonsProvider
       -> GET /api/{product}/lagoons
  -> useScadaMapBundle
       -> src/assets/positions/{lagoon_id}.json
  -> svgRegistry
       -> src/svg/*.tsx
  -> useScadaRealtime
       -> WS /ws/{product}/{lagoon_id}
  -> useHistory
       -> GET /api/{product}/history
  -> usePumpEventsLast3
       -> GET /api/{product}/lagoons/{lagoon_id}/pump-events/last-3
  -> useAlarmThresholds
       -> GET/PUT /api/alarms/{lagoon_id}/thresholds/pt-fit
```

## Lagunas con Escena Local

Las escenas se descubren automaticamente con `import.meta.glob("../assets/positions/*.json")`. El nombre del archivo o el campo `lagoon_id` embebido registran la laguna.

Ejemplos actuales:

- `aquavista`
- `aquaterra`
- `ary`
- `ava_lagoons`
- `costa_del_lago`
- `laguna_santa_rosalia`
- `central_hub_dubai`
- `gouna`
- `kirah`
- `small_sim`

## SmallLagoons

La escena actual de SmallLagoons esta en:

- `src/assets/positions/small_sim.json`
- `src/svg/small_layout_1.tsx`

Tags esperados por la escena:

- `PT-123`
- `AE-100`
- `AE-022`
- `TEMP`
- `ORP`
- `Dosif`

Funciones visuales relevantes:

- `images[]` permite montar assets desde `src/lagoons/img/*`.
- `lagoon_metrics_overlay` pinta TEMP, ORP y Dosif sobre el plano.
- `small_layout_1.tsx` tiene popups DOSIF y hitbox accesible para el popup de bomba `Pump recirculation`.

## Documentacion Relacionada

- `docs/ARCHITECTURE.md`
- `docs/API_CONTRACTS.md`
- `docs/TROUBLESHOOTING.md`
- `docs/SCADA_UI_CHANGES.md`
- `docs/SVG_EDITING_GUIDE.md`
- `docs/GUIA_NUEVA_LAGUNA.md`
- `docs/HTTPS_IIS.md`
