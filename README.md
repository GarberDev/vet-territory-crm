# Veterinary Territory Web CRM (v5.0)

An iPad-first, zero-server Veterinary Territory Map CRM hosted statically on **GitHub Pages**, where each sales rep's private **Google Sheet + Google Apps Script Web App** acts as their live backend database ($0/month, zero shared data leakage).

**Live App:** https://garberdev.github.io/vet-territory-crm/

## Key Features
- **iPad-First PWA Ergonomics**: Locked `100dvh` viewport, Apple Web App meta tags (`Add to Home Screen`), 44×44px+ touch targets, Apple Pencil Scribble & voice dictation ready inputs.
- **Full-Screen MapLibre GL JS Territory Map**: 10 customizable Route Color pills, Today's Scheduled Route link, live GPS location dot, Map Paint Mode, and deterministic jitter for overlapping pins at the same street address.
- **Bill-To/Ship-To `.xlsx` ERP Importer (SheetJS)**:
  - Dynamically locates `Salesman 1 Name` header row and extracts `Data as of:` date.
  - Consolidates corporate Bill-To AP rows vs physical Ship-To clinic pins so map pins never land out-of-state.
  - Links MVSO Online Store accounts (`Class 84` / `4XXXXXX` → `0XXXXXX`) onto the parent clinic.
  - Smart auto-generated nicknames with user lock (`nickname_locked`) and non-destructive re-imports.
  - Free Nominatim (OpenStreetMap) batch geocoding for new clinics only, cached permanently in Google Sheets.
- **Clinic 360° Slide-Over Drawer**: Editable locked nickname, ERP metadata & corporate billing info, dual-layer Notes (Pinned Operational Cheat-Sheet + Chronological Visit Log), unlimited POCs, unlimited labeled Emails with Promo BCC toggles, and AI Email Draft Composer.
- **Classic CRM Directory & Route Schedule Calendar**: Faceted table filters + 1-tap Copy Filtered Promo Emails (BCC), plus a monthly Route Schedule Calendar synced to the homepage map bar.
- **Per-Rep Isolation & 5-Step Guided Onboarding Wizard**: Google Identity Services or Email/Token sign-in, per-user local cache namespacing (`vetcrm:session:<email>`), one-tap `Code.gs` copy, auto-generated `API_TOKEN`, and live 7-tab backend verification.

## Quick Setup (Private Google Sheet Backend)
1. Open the live app and sign in (or explore the built-in Interactive Demo Territory first).
2. Follow the 5-step Guided Setup Wizard:
   - Paste your private Google Sheet link.
   - Copy [`apps-script/Code.gs`](./apps-script/Code.gs) into **Extensions → Apps Script** and run `setupSheets()` once.
   - Add `API_TOKEN` (and optional `AUTHORIZED_EMAIL` / `LLM_API_KEY`) in **Project Settings → Script Properties**.
   - Deploy as a **Web app** (`Execute as: Me`, `Who has access: Anyone`) and paste the `/exec` URL.
   - Verify all 7 tabs and upload your Bill-To/Ship-To `.xlsx` export.

## Local Development
```bash
npm install
npm run dev
```
