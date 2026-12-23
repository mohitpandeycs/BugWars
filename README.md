  # Bug Wars

**Retro pixel-art social deduction web app where 3–5 players solve live Python coding challenges while a hidden Imposter sabotages the session.**

<center>

**🎮 Test your coding skills and your ability to spot the imposter!**

</center>

---

## 🎯 Overview

Bug Wars is a multiplayer coding game where players collaborate on Python coding challenges while trying to identify the hidden Imposter among them. Each round, one player is randomly assigned the Imposter role, and the remaining players are Civilians. The Civilians win by completing coding challenges and correctly identifying the Imposter; the Imposter wins by sabotaging the session and avoiding detection.

### Key Features

- **Real-time multiplayer** — Connect via 6-character lobby codes
- **Dynamic role assignment** — Random Imposter selection each round
- **Category-based coding rounds** — Challenges from categories like "Data Structures & Algorithms"
- **Emergency meetings** — Call votes to eject suspected Imposters
- **Auto-cleanup** — Players removed on tab close with `pagehide` + beacon/keepalive
- **Play-again loop** — Seamless game reset without page reload

---

## ✨ Features

### Core Multiplayer Flow

- Create room with 6-character code
- Join room with unique player name
- Ready-up flow and host-controlled game start
- Secret role assignment (Civilian / Imposter)
- Category voting and round progression
- Emergency meeting and full-room voting resolution
- Endgame + play again loop

### Real-Time Gameplay

- Shared coding round collaboration (room + round sync)
- Team chat updates during coding rounds
- Remote cursor sharing
- Imposter sabotage actions with cooldown

### Reliability Improvements

- No mock voting logic in active gameplay flow
- Emergency meetings support votes from **all active players**
- Player is auto-removed from room on tab close (`pagehide` + beacon/keepalive)
- Meeting finalization properly ejects voted player and resumes gameplay

---

## 📁 Project Structure

```text
/
├── backend/                  — Express API for lobby, game state, and persistence
│   ├── src/                  — Server logic (server.js, game.js, store.js)
│   ├── data/store.json       — File-based state store for lobby continuity
│   ├── Dockerfile            — Container configuration
│   └── eslint.config.js      — ESLint configuration
├── frontend/                 — React + Vite game client
│   ├── src/                  — Source components and pages
│   ├── public/               — Static assets
│   ├── vite.config.js        — Vite development config
│   ├── tailwind.config.js     — Tailwind CSS configuration
│   └── postcss.config.js     — PostCSS configuration
├── docs/                     — Project metadata
│   └── project.json          — Project configuration
├── README.md                 — This file
└── .gitignore                — Git ignore rules
```

```text
/frontend
  /src
    /components
    /pages
    /services
/backend
  /src
  /data/store.json
/docs/project.json
README.md
```

---

## 📋 Prerequisites

Ensure you have the following installed:

| Tool | Version |
|------|---------|
| **Node.js** | 18+ |
| **pnpm** | 8+ |

<details>
<summary>Check versions</summary>

```bash
node -v
pnpm -v
```
</details>

---

## 🛠️ Installation

Install dependencies for both frontend and backend:

```bash
pnpm --dir backend install
pnpm --dir frontend install
```

---

## ▶️ Running the Project

### Terminal A — Backend

```bash
pnpm --dir backend dev
```

**Backend URL:** `http://localhost:3000`

**Health check:**

```bash
curl http://localhost:3000/api/health
```

### Terminal B — Frontend

```bash
pnpm --dir frontend dev
```

**Frontend URL:** `http://localhost:5173`

---

## 🔧 Build & Quality Checks

### Frontend

```bash
pnpm --dir frontend lint
pnpm --dir frontend build
```

### Backend Syntax Check

```bash
node --check backend/src/server.js
node --check backend/src/game.js
node --check backend/src/store.js
```

---

## 🔌 API Reference

### Lobby & Presence

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/lobbies` | Create lobby |
| `POST` | `/api/lobbies/:code/join` | Join lobby |
| `GET` | `/api/lobbies/:code` | Fetch live lobby state |
| `POST` | `/api/lobbies/:code/leave` | Leave room (also used on tab close) |
| `POST` | `/api/lobbies/:code/toggle-ready` | Toggle ready status |
| `POST` | `/api/lobbies/:code/start` | Host starts game |

### Meeting Flow

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/lobbies/:code/emergency` | Open emergency meeting |
| `POST` | `/api/lobbies/:code/meeting-vote` | Cast vote |
| `POST` | `/api/lobbies/:code/meeting-resolve` | Force resolve when timer ends |
| `POST` | `/api/lobbies/:code/meeting-complete` | Finalize ejection + return to game |

### Round Flow

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/lobbies/:code/category` | Set selected category |
| `POST` | `/api/lobbies/:code/round-complete` | Progress round or declare civilians win |
| `POST` | `/api/lobbies/:code/play-again` | Reset game to lobby |

---

## 8) Manual End-to-End Verification Checklist

Use this sequence after startup:

1. Create room as Host
2. Join with 2+ players
3. Ready all non-host players
4. Start game as host
5. Trigger emergency meeting
6. Cast votes from all active players
7. Verify vote result and ejection reveal
8. Verify return to gameplay screen
9. Close one player tab, verify player is removed from room
10. Complete rounds and verify final result flow

---

## ⚠️ Troubleshooting

| Issue | Resolution |
|-------|------------|
| **App does not move after Start** | Ensure all non-host players are ready · Verify backend is running on port `3000` · Confirm frontend can reach `/api` routes |
| **Emergency votes not progressing** | Confirm players are active in room · Verify each active player votes once · On timeout, backend resolves via `meeting-resolve` and finalize flow |
| **Player ghost remains after tab close** | `pagehide` leave signal is sent via `sendBeacon` or keepalive fallback · If browser blocks background send, polling sync will still refresh lobby members |
| **Backend not starting** | Ensure `PORT` environment variable is not conflicting · Check that `data/store.json` directory is writable |
```

---

## 📝 Notes

- Current build may show a non-blocking bundle-size warning during `vite build`. This does **not** block runtime correctness; app logic and game flow checks pass.
- If needed later, chunk splitting can be added for performance optimization.
- The file-based state store (`backend/data/store.json`) is suitable for development and small-group usage. For production, consider migrating to a database (PostgreSQL, MongoDB, etc.).
- Maximum 5 players per room, minimum 3 players to start.

---

## 📄 License

**Private/internal project handoff.** This project is intended for client delivery and internal use.
