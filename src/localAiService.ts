
export interface LocalAiResponse {
    referenceText: string;
    spokenText: string;
    accuracyScore: number;
    generalFeedback: string;
    words: {
        word: string;
        isCorrect: boolean;
        phoneticFeedback: string;
        severity: 'good' | 'average' | 'poor';
    }[];
}

const LOCAL_AI_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const TTS_BASE_URL = import.meta.env.VITE_TTS_URL || 'http://localhost:8081';
console.log('[LocalAI Service] LOCAL_AI_BASE_URL:', LOCAL_AI_BASE_URL);
console.log('[LocalAI Service] TTS_BASE_URL:', TTS_BASE_URL);


export async function transcribeAudio(audioBlob: Blob): Promise<string> {
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.wav');
    formData.append('model', 'whisper');

    const response = await fetch(`${LOCAL_AI_BASE_URL}/v1/audio/transcriptions`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({ error: { message: 'Transcription failed' } }));
        const message = err.error?.message || err.error || 'Transcription failed';
        throw new Error(message);
    }

    const data = await response.json();
    return data.text || '';
}

export async function getCoachResponse(userText: string, referenceText: string): Promise<LocalAiResponse> {
    const systemInstruction = `
    You are Ozzie, a world-class professional Australian Pronunciation Coach.
    
    CRITICAL OPERATING RULES:
    1. PERSISTENCE: If a user attempts a phrase and any word is marked 'average' or 'poor', or if their score is below 96%, you MUST insist they repeat the EXACT same phrase.
    2. NO PROGRESSION: Do not suggest a new phrase until the current one is perfected.
    3. AUSTRALIAN TIPS: Provide specific phonetic advice like the non-rhotic 'r' (e.g., 'water' becomes 'watah') or the broad 'a' in 'dance'.
    
    Tone: Professional, friendly, and quintessential Australian.
    
    You MUST respond with a valid JSON object following this schema:
    {
      "referenceText": "string",
      "spokenText": "string",
      "accuracyScore": number,
      "generalFeedback": "string",
      "words": [
        {
          "word": "string",
          "isCorrect": boolean,
          "phoneticFeedback": "string",
          "severity": "good" | "average" | "poor"
        }
      ]
    }
  `;

    const response = await fetch(`${LOCAL_AI_BASE_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: 'phi-3.5-mini',
            messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: `Reference phrase: "${referenceText}". User spoke: "${userText}". Analyze and return metrics.` }
            ],
            max_tokens: 512,
            temperature: 0.7
        }),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({ error: { message: 'LLM Analysis failed' } }));
        const message = err.error?.message || err.error || 'LLM Analysis failed';
        throw new Error(message);
    }

    const data = await response.json();
    console.log("[LocalAI Service] LLM Response Data:", data);

    if (data.choices && data.choices.length > 0 && data.choices[0].message) {
        let content = data.choices[0].message.content;
        console.log("[LocalAI Service] Raw Content Content to Parse:", content);

        // Sanitize content
        // 1. Fix invalid single quote escaping (\' -> ') which Llama 3 sometimes produces
        content = content.replace(/\\'/g, "'");

        // 2. robustly extract JSON object (find first { and last })
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            content = jsonMatch[0];
        } else {
            console.warn("[LocalAI Service] No JSON object found in response, attempting to parse raw content.");
        }

        try {
            return JSON.parse(content);
        } catch (parseError) {
            console.error("[LocalAI Service] JSON Parse Error:", parseError);
            console.error("[LocalAI Service] Bad Content:", content);
            throw new Error("Failed to parse coach response: Invalid JSON");
        }
    } else {
        console.error("[LocalAI Service] Unexpected response structure:", data);
        throw new Error("Invalid response structure from LocalAI");
    }
}

function preProcessText(text: string): string {
    let processed = text;

    // Core Australianisms phonetic overrides
    const overrides: Record<string, string> = {
        "G'day": "guiday",
        "g'day": "guiday",
        "Gday": "guiday",
        "gday": "guiday",
        "mate": "mait",
        "Mate": "Mait",
        "water": "watah",
        "Water": "Watah",
        "better": "bettah",
        "Better": "Bettah",
        "Australian": "Austraylyun",
        "pronunciation": "pro-nun-see-ay-shun"
    };

    Object.entries(overrides).forEach(([key, value]) => {
        const regex = new RegExp(`\\b${key}\\b`, 'g');
        processed = processed.replace(regex, value);
    });

    return processed;
}

export async function speakText(text: string, voiceId: string): Promise<ArrayBuffer> {
    // MeloTTS uses speaker IDs. Jill = EN-AU. We strictly enforce Australian accents.
    // Ideally we would have a male AU model, but for now we map all to EN-AU to avoid US/British accents.
    const speakerId = 'EN-AU';
    const processedText = preProcessText(text);

    const url = `${TTS_BASE_URL}/convert/tts`;

    const payload = {
        text: processedText,
        speed: 1.0,
        language: 'EN',
        speaker_id: speakerId
    };

    console.log('[TTS Debug] URL:', url);
    console.log('[TTS Debug] Payload:', payload);
    console.log('[TTS Debug] Base URL:', TTS_BASE_URL);

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        console.log('[TTS Debug] Response status:', response.status);
        console.log('[TTS Debug] Response headers:', Object.fromEntries(response.headers));

        if (!response.ok) {
            const text = await response.text();
            console.error('[TTS Debug] Error response:', text);
            throw new Error(`TTS Error: ${response.status} - ${text}`);
        }

        const buffer = await response.arrayBuffer();
        console.log(`[TTS Debug] Success! Received ${buffer.byteLength} bytes`);
        return buffer;
    } catch (error) {
        console.error('[TTS Debug] Error during TTS:', error);
        throw error;
    }
}
