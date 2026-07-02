# Dressity Web 2 - AI Fashion Design Studio

Modern full-stack web app where users describe outfit preferences and generate AI fashion concept images.

## Tech Stack

- Frontend: React + Vite + Tailwind CSS
- Backend: Node.js + Express
- AI: OpenAI Images API (`gpt-image-1`) + free Pollinations fallback

## Project Structure

- `client` - React frontend
- `server` - Express backend

## Setup

1. Backend env:
   - Copy `server/.env.example` to `server/.env`
   - Optional: add your OpenAI key in `OPENAI_API_KEY`
   - Optional: set `IMAGE_PROVIDER`:
     - `auto` (default): use OpenAI when available, otherwise free Pollinations
     - `pollinations`: always use free Pollinations
     - any other value with OpenAI key: OpenAI only
2. Frontend env:
   - Copy `client/.env.example` to `client/.env`
   - Keep `VITE_API_BASE_URL=http://localhost:5000` (or update if backend runs elsewhere)

## Run Locally

### 1) Start backend

```bash
cd server
npm install
npm run dev
```

Backend runs at `http://localhost:5000`

### 2) Start frontend

```bash
cd client
npm install
npm run dev
```

Frontend runs at the Vite local URL (usually `http://localhost:5173`)

## API

### `POST /generate-dress`

Request body:

```json
{
  "occasion": "wedding",
  "budget": 5000,
  "colorPalette": "#4169E1,#FFD700",
  "fabric": "silk",
  "style": "traditional",
  "gender": "women",
  "season": "summer",
  "prompt": "A royal blue silk gown with golden embroidery, elegant and modern",
  "variationCount": 1
}
```

Response:

```json
{
  "fullPrompt": "...compiled prompt...",
  "imageUrl": "https://...",
  "images": ["https://..."],
  "provider": "openai|pollinations",
  "warning": "optional fallback warning"
}
```

## Included Features

- Hero section with colorful gradients and CTA
- Interactive outfit form with icons and validation
- Prompt text area for detailed description
- Animated loading state while generating
- Generated image preview + download action
- Error handling for API and validation failures
- Responsive layout for mobile and desktop
- Dark/light mode toggle
- Variations input (1-3 images requested)
- Simple in-session generated design history
