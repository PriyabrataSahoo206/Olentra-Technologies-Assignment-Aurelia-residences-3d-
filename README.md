# AURELIA RESIDENCES — 3D Luxury Real-Estate Showcase

> *"Sculpted Glass & Skyward Living in the Financial District, Hyderabad"*  
> **Vanguard Architectural Developments**

An interactive, end-to-end 3D WebGL architectural real-estate showcase featuring a procedural twin-tower complex (Tower A: 18 floors, Tower B: 14 floors) with recessed curtain-wall glass, brushed champagne-gold mullions, cantilevered sky-terraces, an elevated **Level 10 infinity-pool sky-bridge**, landscaped reflecting water court with architectural uplighting, smooth `Day` / `Sunset` / `Night` atmospheric lighting interpolation, bidirectional 3D floor raycasting, 3D architectural cutaway floor plates, precision CAD SVG blueprints, an interactive 360° panoramic room tour with material hotspots, and a real Nodemailer SMTP private viewing booking service.

---

## Architecture Overview

```text
.
├── src/
│   ├── data/residences.ts                  # Architectural data for Levels 01–18, 4 units/floor, blueprints & 360° metadata
│   ├── utils/
│   │   ├── stateMachine.ts                 # Spatial state machine (HERO -> FLOOR_VIEW -> APARTMENT_PLAN -> TOUR_360)
│   │   ├── bookingValidation.ts            # Strict validation, RFC 5322 sender sanitization, future-date guard & HTML escaping
│   │   └── webglUtils.ts                   # Renderer lifecycle, RoomEnvironment, GLSL sky shader & procedural PBR maps
│   ├── components/
│   │   ├── scene/
│   │   │   ├── BuildingCanvas.tsx          # Twin-tower 3D procedural scene, Level 10 infinity sky-bridge & smooth lighting
│   │   │   ├── FloorPlate3D.tsx            # Elevated isometric 3D cutaway floor plate with 4 selectable residences
│   │   │   └── Panorama360Viewer.tsx       # THREE.BackSide 360° viewer with drag/pinch FOV zoom, 3 rooms & hotspots
│   │   └── ui/
│   │       ├── Navbar.tsx                  # Floating luxury HUD navbar & Day/Sunset/Night switcher
│   │       ├── LevelSelectorDrawer.tsx     # Bidirectional Levels 01–18 drawer synced with 3D raycasting
│   │       ├── ResidenceSpecCard.tsx       # Live unit status, area, balconies & architectural specs card
│   │       ├── FloorPlanBlueprint.tsx      # Interactive CAD SVG blueprint with RERA/Super Built-Up metrics & compass
│   │       ├── BookingModal.tsx            # Real POST /api/bookings integration (empty initial fields, zero mocks)
│   │       ├── AboutModal.tsx              # Vanguard Architectural Developments overview
│   │       └── LoadingScreen.tsx           # Architectural entrance screen with live progress indicator
│   └── App.tsx                             # Root state machine orchestration
├── server.ts                               # Integrated Express + Vite full-stack server (port 3000) with Nodemailer SMTP
├── backend/                                # Standalone Bun + Elysia SMTP API microservice (Render / Railway / Fly.io)
│   ├── package.json
│   ├── .env.example
│   └── src/index.ts
└── .env.example
```

---

## Local Setup

### 1. Integrated Full-Stack App (Frontend + Express SMTP API on Port 3000)

```bash
cp .env.example .env
# Populate SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, optional SMTP_FROM, and SALES_RECEIVER_EMAIL
npm install
npm run dev
```

Visit `http://localhost:3000`.

### 2. Standalone Bun + Elysia Backend Service (Optional Decoupled Deployment on Port 4000)

```bash
cd backend
cp .env.example .env
# Populate SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, optional SMTP_FROM, SALES_RECEIVER_EMAIL, and FRONTEND_URL
bun install
bun run dev
```

To point the frontend at the standalone Bun + Elysia backend, set:

```bash
VITE_API_URL=http://localhost:4000
```

---

## Environment Variables

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `SMTP_HOST` | Server | SMTP server hostname (default `smtp.gmail.com`) |
| `SMTP_PORT` | Server | SMTP TLS port (default `465`) |
| `SMTP_USER` | Server | SMTP username or Gmail address |
| `SMTP_PASS` | Server | 16-character Gmail App Password or SMTP relay password (never commit) |
| `SMTP_FROM` | Server | Optional verified RFC 5322 sender email (recommended if `SMTP_USER` is a relay username) |
| `SALES_RECEIVER_EMAIL` | Server | Sales desk inbox receiving private viewing alerts |
| `FRONTEND_URL` | Server | Allowed CORS origin for API requests |
| `VITE_API_URL` / `NEXT_PUBLIC_API_URL` | Client | Optional external API URL (leave empty for same-origin `/api/bookings`) |

---

## Deployment Guide

### Frontend (Vercel)
1. Connect repository to Vercel with build command `npm run build` and output directory `dist`.
2. Add `VITE_API_URL=https://your-elysia-service.onrender.com` in Vercel Project Environment Variables.

### Backend (Render / Railway / Fly.io)
1. Create a new Web Service pointing to the `/backend` directory with runtime **Bun**.
2. Build command: `bun install`, Start command: `bun run start`.
3. Configure `PORT`, `FRONTEND_URL` (your Vercel domain), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (optional), and `SALES_RECEIVER_EMAIL`.
4. Verify health at `GET https://your-elysia-service.onrender.com/health`.

---

## 3D Geometry & Texture Attribution

- **Twin-Tower Complex, Podium, Level 10 Infinity Sky-Bridge, Cantilevered Sky-Terraces, Reflective Water Court, Trees & 3D Cutaway Floor Plates**: 100% custom procedural Three.js geometry (`THREE.BoxGeometry`, `THREE.CylinderGeometry`, `THREE.ConeGeometry`, `THREE.DodecahedronGeometry`, `THREE.InstancedMesh`) with studio PBR `RoomEnvironment` IBL, custom GLSL atmospheric sky shader, and procedural HTML5 Canvas window-glow, marble, teak, and limestone micro-relief textures. Zero external `.glb` or third-party texture CDN dependencies.
- **360° Interior Panoramas & Architectural Editorial Banner**: Locally hosted high-resolution architectural renders in `src/assets/images/` (zero CORS failures) with automatic procedural equirectangular canvas fallback inside `Panorama360Viewer.tsx`.

