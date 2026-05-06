# 🪐 Orbit
A project-orbit task manager: each **project** is a sun, **tasks** are planets on radial workflow spokes—drag to change status, drop on the sun to complete, with a WebGL **React Three Fiber** constellation, bloom, and audio.

🌐 **Repository:** [github.com/Muuustafaa03/orbit](https://github.com/Muuustafaa03/orbit)  
🌐 **Live app:** [orbit-sigma-two.vercel.app](https://orbit-sigma-two.vercel.app/)  
🧱 **Stack:** Vite + React + TypeScript + Three.js + `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing` + Framer Motion

---

## 🛠️ What it does
- **Multi-project workspaces** — switch projects; archive completed orbits.
- **Constellation view** — orthographic 3D scene: sun = project hub, planets = tasks with **deadline-driven** color and glow.
- **Workflow drag** — drag a planet along its spoke to snap to **In review / In development / Not started** markers.
- **Sun absorb** — drop a task on the sun to complete it (light burst + SFX).
- **List view** — alternate UI for tasks when you want a classic layout.

---

## 📦 Project setup

### 1) Clone and install
```bash
git clone https://github.com/Muuustafaa03/orbit.git
cd orbit
npm install
```

### 2) Development server
```bash
npm run dev
```
Opens the Vite dev server (default port in terminal).

### 3) Production build
```bash
npm run build
```
Output: `dist/` — suitable for **Vercel** (static framework preset or Vite).

### 4) Preview production build locally
```bash
npm run preview
```

---

## 🚀 Deploy on Vercel (after push)
1. Import this repo in [Vercel](https://vercel.com).
2. Framework preset: **Vite** (or Other → build `npm run build`, output `dist`).
3. No environment variables required for the default client-only build.

---

## ⚠️ Notes
- **Audio:** Uses Web Audio for UI sounds; browser autoplay policies may require a user gesture on first visit.
- **Motion:** The constellation can include idle tableau rotation and post-processing; respects reduced-motion where wired in the UI layer.

---

## 💼 Credits
Built by [Muuustafaa03](https://github.com/Muuustafaa03).
