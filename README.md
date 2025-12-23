# Ozzie Voice Coach - Australian Pronunciation App

Master the professional Australian accent with real-time AI feedback. This app uses the Gemini 2.5 Flash Native Audio model to analyse your speech and compare it against General Australian English (AuE) standards.

## Features
- **Phrase Suggestions:** Curated phrases for greeting, travel, and general conversation.
- **Real-time Recording:** Clean listening UI with waveform visualisation.
- **Accent Analysis:** Detailed phonetic feedback and word-level comparison.
- **Progress Tracking:** History charts showing your improvement over time.
- **Local Storage:** All your data stays on your device.

## Prerequisites
- Docker and Docker Compose installed.
- A Google Gemini API Key.

## Quick Start

1. Create a `.env` file in the root directory:
   ```bash
   GEMINI_API_KEY=your_gemini_api_key_here
   # Or use API_KEY=...
   ```

2. Run the application:
   ```bash
   docker-compose up --build -d
   ```

3. Open your browser and navigate to:
   ```
   http://localhost
   ```

   *Note: The app runs on port 80 locally, backed by a development server on port 5173 inside the container.*

## Development
The project is built using:
- **React 18** with **TypeScript**
- **Tailwind CSS** for modern UI styling
- **Google Gemini SDK** (@google/genai)
- **Recharts** for progress visualization
- **Docker** for containerized environment

### Hot Reloading
The Docker container runs a Vite development server. Changes made to files in the `src/` directory will be instantly reflected in the browser without needing a rebuild.

## Australian Accent Focus
The AI coach is instructed to look for specific AuE characteristics:
- Non-rhotic 'r' (e.g., 'water' sounds like 'watah')
- Distinctive diphthongs (e.g., 'mate', 'today')
- T-flapping in casual contexts
- Rising intonation in statements (AQI)
