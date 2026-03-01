# EdTechHack - API Setup Guide

## Problem: Only Getting Fallback Mock Text

If you're seeing mock responses instead of real AI-generated content, it means the **GEMINI_API_KEY is not set**.

## Solution: Get and Set Your API Key

### Step 1: Get a Free Google Gemini API Key

1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Click on **"Create API Key"**
3. Choose **"Create API key in new project"**
4. Copy the generated API key

### Step 2: Add the API Key to Your Project

#### Option A: Using .env File (Recommended)

1. In the project root directory, open or create a `.env` file
2. Add your API key:
```
GEMINI_API_KEY=your-copied-api-key-here
```

3. Save the file

#### Option B: Using Command Line

```bash
# On macOS/Linux
export GEMINI_API_KEY=your-copied-api-key-here
npm run dev

# On Windows PowerShell
$env:GEMINI_API_KEY="your-copied-api-key-here"
npm run dev
```

### Step 3: Verify Setup

When you start the server with `npm run dev`, you should see:

```
✅ GEMINI_API_KEY is set - AI features are active
```

Instead of:

```
⚠️  GEMINI_API_KEY not found - using fallback responses
```

## How It Works

- **With API Key**: Real responses from Google Gemini AI, personalized tutoring
- **Without API Key**: Fallback mock responses that are generic educational content

## Troubleshooting

### "Still seeing mock responses"

1. **Check the startup message** - Does it show ✅ or ⚠️?
2. **Restart the server** - Changes to `.env` require a server restart
3. **Verify the key** - Make sure you copied the entire API key without spaces
4. **Check .env location** - The `.env` file must be in the project root directory

### API Rate Limits

The free tier has usage limits. If you hit the limit:
- You'll automatically get fallback responses
- Try again after the rate limit resets

### Getting More Quota

Visit [Google AI Studio](https://makersuite.google.com/app/apikey) to check your usage and upgrade if needed.

## Files Changed

- `.env` - Contains your GEMINI_API_KEY
- `server/index.ts` - Now loads environment variables automatically
- `package.json` - Added `dotenv` dependency

## Next Steps

Once API key is set:

1. Run `npm install` (to install the new dotenv package)
2. Run `npm run dev`
3. Open `http://localhost:5173`
4. Try chatting - you should now get real AI responses!
