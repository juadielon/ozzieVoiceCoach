# Ozzie Voice Coach - Australian Pronunciation App

Master the professional Australian accent with real-time AI feedback. This app uses a fully local AI stack to analyse your speech and provide detailed phonetic feedback, ensuring a private and responsive experience.

## Features
- **Phrase Suggestions:** Curated phrases for greeting, travel, and general conversation.
- **Real-time Recording:** Clean listening UI with waveform visualisation.
- **Accent Analysis:** Detailed phonetic feedback and word-level comparison using **Llama 3**.
- **Local TTS:** High-quality Australian text-to-speech using **MeloTTS** (with Sidecar capability).
- **Progress Tracking:** History charts showing your improvement over time.
- **Privacy First:** All processing happens locally on your machine.

## Architecture

The project is built using a modern, containerized stack:

- **Frontend:**
  - **React 19:** Latest React features for a responsive UI.
  - **TypeScript:** For type-safe code and better developer experience.
  - **Tailwind CSS:** Utility-first CSS framework for rapid styling.
  - **Vite:** Next-generation frontend tooling that offers a lightning-fast development server with Hot Module Replacement (HMR). It bundles the application for production, optimising assets for performance.

- **Backend Services:**
  - **LocalAI:** A drop-in replacement for OpenAI API, running the **Llama 3 8B Instruct** (`Llama-3.2-3B-Instruct.Q4_K_M.gguf`) model for linguistic analysis.
  - **MeloTTS:** A high-quality Text-to-Speech service focusing on the Australian (`EN-AU`) accent.
  - **Whisper:** Uses `ggml-base.en.bin` for speech-to-text transcription.

- **Orchestration:**
  - **Docker Compose:** Manages the multi-container application, networking, and volume persistence.

## Interaction Flow

Understanding how the services talk to each other during a practice session:

### 1. Coach Speaks (Text-to-Speech)
1.  **React App** sends a request to `LocalAI` with the text (e.g., "G'day mate!").
2.  **LocalAI** forwards this request to the `MeloTTS` service.
3.  **MeloTTS** generates the audio (WAV) using the specific Australian voice model.
4.  **Audio** is returned to the browser.
5.  **React App** plays the audio using the Web Audio API.

### 2. User Responds (Speech-to-Text)
1.  **User** speaks into the microphone.
2.  **React App** records the audio locally.
3.  **Audio Blob** is sent to `LocalAI`'s `/v1/audio/transcriptions` endpoint.
4.  **LocalAI** uses the **Whisper** model to transcribe the audio into text.
5.  **Transcription** is returned to the interface.

### 3. Coach Feedback (LLM Analysis)
1.  **React App** constructs a prompt with the user's transcription and the reference phrase.
2.  **Prompt** is sent to `LocalAI`'s `/v1/chat/completions` endpoint.
3.  **LocalAI** runs the **Llama 3** model to analyse the pronunciation and grammar.
4.  **JSON Response** is generated containing accuracy scores and specific feedback.
5.  **React App** displays the score and triggers the "Coach Speaks" flow again to read the feedback aloud.

## Prerequisites
- **Docker** and **Docker Compose** installed.
- **8GB+ RAM** recommended (for running LLM and TTS models).
- **Disk Space:** ~5-10GB for Docker images and AI models.

**Note:** Large AI model files are downloaded during the **Docker build** process and baked into the image. This increases the initial build time but ensures portability and instant startup. The `models/` directory in this repo is only for configuration files (`.yaml`).

## Quick Start

1. **Build and Run the application:**
   ```bash
   docker-compose up --build -d
   ```
   *Note: This command includes a build step for the `local-ai` service which downloads ~2GB of models. This ensures the models are baked into the container for faster startup times on subsequent runs.*

2. **Wait for services to be ready:**
   The containers will start immediately, but MeloTTS may take a moment to initialize. You can check the logs:
   ```bash
   docker-compose logs -f local-ai
   ```

3. **Open the app:**
   Navigate to:
   ```
   http://localhost
   ```
   *The app runs on port 80 locally, proxying requests to the backend services.*

## Stopping the Application

To stop all services and free up resources:
```bash
docker-compose down
```

## Monitoring Logs

- **Frontend Logs:** `docker-compose logs -f web`
- **LocalAI Logs:** `docker-compose logs -f local-ai`
- **MeloTTS Logs:** `docker-compose logs -f melo-tts`

## Development

The project is set up for hot-reloading. Changes to the `src/` directory will be instantly reflected in the browser.

### Project Structure
- `src/`: React source code
- `models/`: Directory where LocalAI models are stored (mapped to container)
- `docker-compose.yml`: Service orchestration configuration

## Australian Accent Focus
The AI coach is instructed to look for specific AuE characteristics:
- Non-rhotic 'r' (e.g., 'water' sounds like 'watah')
- Distinctive diphthongs (e.g., 'mate', 'today')
- T-flapping in casual contexts
- Rising intonation in statements (AQI)

