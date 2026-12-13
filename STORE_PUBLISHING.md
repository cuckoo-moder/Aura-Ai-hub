# Publishing Aura AI Hub (GitHub, Google Play Store & Microsoft Store)

## 1. Fastest Way to Package for Google Play Store & Microsoft Store
Because **Aura AI Hub** is already a full Progressive Web App (PWA) with a Web App Manifest, Service Worker, and 192x192 / 512x512 / Maskable PNG icons:
1. Deploy your app to a permanent public HTTPS URL (e.g. Google Cloud Run, Firebase App Hosting, or your Shared App URL).
2. Open **https://www.pwabuilder.com/** and paste your live HTTPS URL.
3. Click **Package for Stores**:
   - **Google Play Store**: Download the Android (TWA / `.aab`) package, upload the `.aab` in Google Play Console, and host the generated `.well-known/assetlinks.json` inside `public/.well-known/assetlinks.json` so it opens fullscreen without a browser bar.
   - **Microsoft Store**: Download the Windows (`.msix`) package, upload it in Microsoft Partner Center, and submit.

---

## 2. Google Play Store Listing Copy
- **App Name (max 30 chars)**: `Aura AI Hub`
- **Short Description (max 80 chars)**: `Multi-AI Council, Live Voice & Vision, Google Tools, Translator & Chess Arena.`
- **Full Description**:
Aura AI Hub brings multiple AI perspectives, real-time voice and camera intelligence, Google Workspace tools, 100+ language translation, and a live game arena together in one fast, encrypted workspace.

Key Features:
• Single-AI & Multi-AI Group Council: Compare responses side by side, connect external AI web links, and generate a Master Verdict report with one click.
• Real-Time Live Voice & Camera Call: Have natural two-way voice conversations with interruptible neural speech, live waveforms, and optional camera or screen sharing.
• 11 Google Workspace Tools + 186 Google Services: Read and manage Calendar, Gmail, Drive, Docs, Sheets, Slides, Forms, Tasks, Contacts, Meet, and Classroom with explicit confirmation before any edits.
• Sign Language, OCR, AR & Screen Vision: Translate sign language gestures, scan documents, inspect objects, or analyze your screen in over 100 languages.
• Chess Engine & Live Screen Game Coach: Play FIDE-legal chess against Aura, watch Aura auto-play, or share your screen for live tactical coaching.
• End-to-End Encrypted Vault: Protect conversations with a personal AES-256-GCM vault passcode and offline sync.

---

## 3. Microsoft Store Listing Copy
- **App Title**: `Aura AI Hub`
- **Short Description**: `All-in-one multi-AI council, real-time voice & camera assistant, Google Workspace hub, translator, and chess arena.`
- **Search Keywords**: `AI assistant`, `multi AI`, `voice assistant`, `sign language`, `translator`, `Google Workspace`, `chess engine`, `productivity`

---

## 4. License (MIT)
See `LICENSE` in the root directory.
