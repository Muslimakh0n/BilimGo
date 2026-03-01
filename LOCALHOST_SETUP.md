# EdTechHack - Localhost Setup Guide

## Quick Start

This project runs on **localhost** with a client-server architecture:
- **Client**: Vite dev server on `http://localhost:5173`
- **Server**: Express.js API on `http://localhost:3001`

---

## Prerequisites

Make sure you have installed:
- Node.js (v18+)
- npm or pnpm

---

## Installation Steps

### 1. Install Dependencies

```bash
npm install
# or
pnpm install
```

### 2. Set Environment Variables

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your-gemini-api-key-here
```

Get your GEMINI_API_KEY from: https://aistudio.google.com/

### 3. Start Development Server

Run both client and server simultaneously:

```bash
npm run dev
# or
pnpm dev
```

This command runs:
- **Client**: Vite server on port 5173
- **Server**: Express server on port 3001

---

## How It Works

### Architecture

```
Browser (http://localhost:5173)
         |
         | API calls to /api/*
         |
Vite Proxy (localhost:5173)
         |
         | Forwards to
         |
Express Server (http://localhost:3001)
         |
         | Processes requests
         |
Google Gemini API
```

### Key Endpoints

- `POST /api/chat` - Send messages and get AI responses
- `POST /api/upload` - Upload and process documents (PDF, DOCX, TXT)
- `GET /api/health` - Health check

---

## Troubleshooting

### Chat Not Working?

1. **Check API Key**: Ensure `GEMINI_API_KEY` is set in `.env`
   ```bash
   echo $GEMINI_API_KEY  # on Unix/Mac
   echo %GEMINI_API_KEY%  # on Windows
   ```

2. **Check Both Servers**: Make sure both are running
   - Client: `http://localhost:5173` (should load the app)
   - Server: `http://localhost:3001/api/health` (should return `{"status":"ok",...}`)

3. **Browser Console**: Open DevTools (F12) and check for error messages

4. **Server Logs**: Check the terminal where you ran `npm run dev` for server errors

### Port Already in Use?

If port 5173 or 3001 is already in use, stop the conflicting process or modify the ports in `vite.config.ts` and `server/index.ts`.

---

## Build & Deployment

### For Production Build

```bash
npm run build
npm start
```

This creates an optimized build and serves both client and server.

---

## Features

✅ **Socratic Tutoring** - AI guides you through concepts step-by-step
✅ **Multiple Learning Modes** - Knowledge Map or Document Dive
✅ **Learning Styles** - Nerd (technical) or Kid (simple) explanations
✅ **Multi-Language** - English, Uzbek, Russian
✅ **File Upload** - Process PDF, DOCX, and TXT documents
✅ **Progress Tracking** - Track mastery and concepts learned

---

## Technologies Used

- **Frontend**: React 18, Vite, Framer Motion, Tailwind CSS
- **Backend**: Express.js, TypeScript
- **AI**: Google Generative AI (Gemini)
- **State**: Zustand
- **File Processing**: pdf-parse, mammoth

---

## Support

For issues or questions, check the browser console and server logs for detailed error messages.

