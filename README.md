# Lumen OCR

A modern, privacy-first OCR web app built with Next.js 14 and Tesseract.js.

## Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 14 (App Router) |
| OCR Engine | Tesseract.js v5 (WASM, client-side) |
| Styling | Tailwind CSS + CSS Variables |
| Fonts | DM Serif Display · DM Mono · Outfit |
| Deployment | Vercel |

## Key design decisions

- **Zero backend** — Tesseract.js runs entirely in the browser via WebAssembly. No image is ever uploaded to a server.
- **Client-side only** — The app is a fully static export. No API routes needed.
- **Privacy by default** — All OCR happens locally. Nothing leaves the user's device.

## Deploy to Vercel

```bash
# 1. Clone / download this project
# 2. Push to GitHub
# 3. Import in Vercel dashboard
# 4. Deploy (no env vars needed)
```

Or one-click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Supported formats

PNG · JPG · JPEG · WEBP · TIFF · BMP · GIF

## Extending

To add multi-language support, change the `createWorker` language parameter:

```ts
// English + Spanish
const worker = await createWorker(["eng", "spa"]);

// All languages
const worker = await createWorker("all");
```

Languages are downloaded on-demand from the Tesseract.js CDN.
