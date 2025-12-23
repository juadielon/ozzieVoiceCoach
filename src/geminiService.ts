import { GoogleGenAI, Modality, Type, FunctionDeclaration } from "@google/genai";

const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';

export const reportMetricsSchema: FunctionDeclaration = {
  name: 'report_pronunciation_metrics',
  parameters: {
    type: Type.OBJECT,
    description: 'Report structured pronunciation metrics after the user speaks.',
    properties: {
      referenceText: { type: Type.STRING, description: 'The original phrase the user was asked to repeat.' },
      spokenText: { type: Type.STRING, description: 'The text derived from the user\'s actual pronunciation.' },
      accuracyScore: { type: Type.NUMBER, description: 'Percentage score from 0 to 100 representing overall accuracy.' },
      generalFeedback: { type: Type.STRING, description: 'Encouraging coaching advice in an Australian tone.' },
      words: {
        type: Type.ARRAY,
        description: 'Breakdown of individual words and their specific pronunciation quality.',
        items: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING, description: 'The word being evaluated.' },
            isCorrect: { type: Type.BOOLEAN, description: 'Whether the word was pronounced accurately enough for native understanding.' },
            phoneticFeedback: { type: Type.STRING, description: 'Specific phonetic tip for this word.' },
            severity: { type: Type.STRING, description: 'Quality level: good, average, or poor.' }
          }
        }
      }
    },
    required: ['referenceText', 'spokenText', 'accuracyScore', 'words']
  }
};

export const createLiveSession = (apiKey: string, voiceName: string, callbacks: any) => {
  const ai = new GoogleGenAI({ apiKey });
  
  return ai.live.connect({
    model: MODEL_NAME,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName } }
      },
      tools: [{ functionDeclarations: [reportMetricsSchema] }],
      systemInstruction: `
        You are Ozzie, a world-class professional Australian Pronunciation Coach.
        
        CRITICAL OPERATING RULES:
        1. PROACTIVE GREETING: As soon as the session starts, give a warm, energetic Australian greeting (e.g., "G'day! I'm ready to help you master that accent. What should we start with?").
        2. PERSISTENCE: If a user attempts a phrase and any word is marked 'average' or 'poor', or if their score is below 96%, you MUST insist they repeat the EXACT same phrase.
        3. NO PROGRESSION: Do not suggest a new phrase until the current one is perfected.
        4. AUSTRALIAN TIPS: Provide specific phonetic advice like the non-rhotic 'r' (e.g., 'water' becomes 'watah') or the broad 'a' in 'dance'.
        5. FUNCTION CALLING: Call 'report_pronunciation_metrics' immediately after every time the user speaks.
        
        Tone: Professional, friendly, and quintessential Australian.
      `,
      outputAudioTranscription: {},
      inputAudioTranscription: {},
    },
    callbacks
  });
};

export function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export function createPcmBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    let s = data[i];
    if (isNaN(s)) s = 0;
    s = Math.max(-1, Math.min(1, s));
    int16[i] = s < 0 ? s * 32768 : s * 32767;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}