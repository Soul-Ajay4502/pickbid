<div align="center">

# 🏏 Pickbid

### Cricket auctions & league management, in the browser

Player cards, live auctions, fixtures, ball-by-ball scoring and a public tournament site,<br/>
for local and amateur cricket leagues. No app to install.

[**www.pickbid.online**](https://www.pickbid.online) · [Features](#-features) · [Tech stack](#-tech-stack) · [Getting started](#-getting-started)

![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Postgres](https://img.shields.io/badge/PostgreSQL-336791?logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Hosted_on-Vercel-000?logo=vercel)

</div>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

**🎴 Player cards**<br/>
Photo, stats and role in 9 card styles and 12 colour templates. Players add their own card from a join link, with no account needed.

**🔨 Live auction**<br/>
A bidding room with purse, squad-size and base-price rules the server enforces, so the "Max" on screen is the real limit.

**📺 Watch mode**<br/>
A public link that mirrors every bid and sale live, built for a whole hall following at once.

**🏏 Live scoring**<br/>
Ball-by-ball from a phone, offline-capable: extras, every dismissal, super overs. The match centre, points table, NRR and stats build themselves.

**🗓️ Fixtures**<br/>
Round robin, matches per team, totals or custom ranges, validated before saving and exportable as poster PNGs.

</td>
<td width="50%" valign="top">

**🌐 Tournament Hub**<br/>
Every public league gets its own shareable site: teams, fixtures, table and champion.

**💬 Messages & support**<br/>
WhatsApp-style chat with Pickbid Support: markdown, read ticks, image attachments and unread badges. Pickbid also messages players when they're sold, and the owner can broadcast announcements to every account. Built to grow into direct and group chats.

**🛡️ Platform dashboard**<br/>
Platform-wide analytics and moderation, plus the support inbox.

**🏅 Rewards**<br/>
Private bronze, silver and gold badges and a weekly streak.

**📄 Exports & extras**<br/>
Squad PDFs and posters, participation certificates, league awards (winners, MVP or any honour you name), a league ledger, ID and fee-receipt checks, WhatsApp sharing, PWA, and light and dark themes.

</td>
</tr>
</table>

## 🧰 Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui + Base UI, Motion, Lucide |
| Auth | Auth.js v5 (Google sign-in) |
| Data | PostgreSQL, Sequelize |
| Media | Cloudinary (uploads + on-the-fly sizing) |
| Rendering | `satori` / `next/og` for posters & certificates, `jspdf` for card PDFs |
| Messaging | WhatsApp Cloud API for sale and result notifications |
| Hosting | Vercel |

## 🚀 Getting started

**Prerequisites:** Node.js 20+.

```bash
npm install
npm run dev        # http://localhost:3000
```

The app needs a `.env.local` with database, sign-in and media credentials. Ask a maintainer for access; secrets are never committed.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (also the project's real typecheck) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests: auction rules, PDF text fitting, fixtures, scoring engine |

---

<sub>Contributors and AI agents: read <a href="AGENTS.md">AGENTS.md</a> before writing code. This project pins Next.js 16, which breaks older conventions.</sub>
