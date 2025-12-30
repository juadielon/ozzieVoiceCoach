
import React, { useState, useRef, useEffect } from 'react';
import { COACH_VOICES } from '../constants';
import * as localAi from '../localAiService';
import { PracticeResult, CoachVoice } from '../types';
import ScoreDisplay from './ScoreDisplay';
import AudioVisualizer from './AudioVisualizer';

interface PracticeZoneProps {
  onNewResult: (result: PracticeResult) => void;
}

interface TranscriptEntry {
  role: 'user' | 'coach';
  text: string;
}

const PracticeZone: React.FC<PracticeZoneProps> = ({ onNewResult }) => {
  const [selectedVoice, setSelectedVoice] = useState<CoachVoice>(COACH_VOICES[0]);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'connecting' | 'ready'>('idle');
  const [isCoachTalking, setIsCoachTalking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [userVolume, setUserVolume] = useState(0);
  const [lastResult, setLastResult] = useState<PracticeResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [history, setHistory] = useState<TranscriptEntry[]>([]);
  const [currentCoachPara, setCurrentCoachPara] = useState("");
  const [currentUserPara, setCurrentUserPara] = useState("");

  const [referencePhrase, setReferencePhrase] = useState("G'day mate, how's it going?");
  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const transcriptContainerRef = useRef<HTMLDivElement>(null);

  const cleanup = () => {
    setConnectionStatus('idle');
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => { });
      audioCtxRef.current = null;
    }
    setIsSessionActive(false);
    setIsCoachTalking(false);
    setIsUserSpeaking(false);
    setIsRecording(false);
    setUserVolume(0);
  };

  useEffect(() => {
    if (transcriptContainerRef.current) {
      transcriptContainerRef.current.scrollTop = transcriptContainerRef.current.scrollHeight;
    }
  }, [history, currentCoachPara, currentUserPara]);

  useEffect(() => {
    return () => cleanup();
  }, []);

  const playAudio = async (arrayBuffer: ArrayBuffer) => {
    console.log(`[PracticeZone] playAudio called with ${arrayBuffer.byteLength} bytes`);
    if (!audioCtxRef.current) {
      console.log("[PracticeZone] Creating new AudioContext inside playAudio (fallback)");
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    console.log(`[PracticeZone] AudioContext state: ${ctx.state}`);

    try {
      if (ctx.state === 'suspended') {
        console.log("[PracticeZone] AudioContext suspended, attempting resume...");
        await ctx.resume();
        console.log(`[PracticeZone] AudioContext resumed, new state: ${ctx.state}`);
      }

      console.log("[PracticeZone] Decoding audio data...");
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      console.log(`[PracticeZone] Audio decoded. Duration: ${audioBuffer.duration}s, Channels: ${audioBuffer.numberOfChannels}`);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      setIsCoachTalking(true);
      console.log("[PracticeZone] Starting playback...");
      source.start(0);

      source.onended = () => {
        console.log("[PracticeZone] Playback ended");
        setIsCoachTalking(false);
      };
    } catch (e) {
      console.error("[PracticeZone] Audio decoding/playback failed", e);
      throw new Error("Unable to decode the coach's voice. Try refreshing the page.");
    }
  };

  const startAssistant = async () => {
    cleanup();

    // Initialize AudioContext IMMEDIATELY to capture user gesture
    // This prevents Autoplay Policy blocking after the long async delay
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      try {
        await audioCtxRef.current.resume();
      } catch (e) {
        console.error("Failed to resume AudioContext on click:", e);
      }
    }

    setErrorMessage(null);
    setIsSessionActive(true);
    setConnectionStatus('connecting');
    setHistory([]);
    setLastResult(null);

    try {
      // Check if LocalAI is ready
      const health = await fetch('/local-ai/readyz');
      if (!health.ok) throw new Error("LocalAI is not ready. Please wait for models to load.");

      setConnectionStatus('ready');

      const welcomeText = `G'day! I'm ${selectedVoice.name}, your professional Australian coach. Let's start with a simple phrase: "G'day mate, how's it going?"`;
      // Fetch audio FIRST
      const audio = await localAi.speakText(welcomeText, selectedVoice.id);
      // Then show text and play
      setHistory([{ role: 'coach', text: welcomeText }]);
      await playAudio(audio);

    } catch (err) {
      console.error("Session start failed:", err);
      const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : JSON.stringify(err);
      setErrorMessage(msg);
      setIsSessionActive(false);
      setConnectionStatus('idle');
    }
  };

  const startRecording = async () => {
    if (!window.isSecureContext) {
      setErrorMessage("Microphone access requires a secure context (localhost or HTTPS). If you are accessing this over the network, please use localhost or set up an SSL proxy.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        await processAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setIsUserSpeaking(true);
    } catch (err) {
      setErrorMessage("Microphone access denied.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsUserSpeaking(false);
    }
  };

  const processAudio = async (blob: Blob) => {
    setConnectionStatus('connecting');
    try {
      const userText = await localAi.transcribeAudio(blob);
      if (!userText.trim()) throw new Error("I couldn't hear you. Please try again.");

      console.log("[PracticeZone] User transcribed text:", userText);
      setHistory(prev => [...prev, { role: 'user', text: userText }]);

      console.log("[PracticeZone] Requesting coach response...");
      const result = await localAi.getCoachResponse(userText, referencePhrase);
      console.log("[PracticeZone] Coach response received:", result);
      setLastResult({ id: crypto.randomUUID(), timestamp: Date.now(), ...result });
      onNewResult({ id: crypto.randomUUID(), timestamp: Date.now(), ...result });

      // Fetch audio FIRST
      const audio = await localAi.speakText(result.generalFeedback, selectedVoice.id);
      // Then show text and play
      setHistory(prev => [...prev, { role: 'coach', text: result.generalFeedback }]);
      await playAudio(audio);

      // If they did well, maybe change the phrase?
      if (result.accuracyScore > 90) {
        // Logically we could update referencePhrase here if we want evolution
      }

    } catch (err) {
      console.error("Processing failed:", err);
      const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : JSON.stringify(err);
      setErrorMessage(msg);
    } finally {
      setConnectionStatus('ready');
    }
  };

  const testAudio = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
      console.log("[PracticeZone] Test beep played");
    } catch (e) {
      console.error("[PracticeZone] Test audio failed", e);
      setErrorMessage("System audio check failed. Please check your speaker settings.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6">
      {!isSessionActive ? (
        <div className="space-y-16 py-10">
          <div className="flex justify-end">
            <button onClick={testAudio} className="text-sm font-bold text-slate-400 hover:text-indigo-500 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
              Test System Audio
            </button>
          </div>
          <div className="flex flex-col md:flex-row items-center justify-center gap-16">
            {COACH_VOICES.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVoice(v)}
                className={`relative group flex-1 w-full max-w-[420px] transition-all duration-700 rounded-[4rem] p-6 ${selectedVoice.id === v.id
                  ? 'bg-white shadow-[0_20px_80px_-20px_rgba(0,0,0,0.15)] ring-4 ring-indigo-500 scale-[1.03]'
                  : 'hover:bg-white hover:shadow-xl opacity-70 hover:opacity-100'
                  }`}
              >
                <div className="flex flex-col items-center gap-10 py-10">
                  <div className="relative">
                    <div className={`absolute -inset-6 rounded-full blur-[60px] transition-opacity duration-1000 ${selectedVoice.id === v.id ? 'bg-indigo-400/30 opacity-100' : 'opacity-0'}`}></div>
                    <img src={v.image} className={`w-72 h-72 rounded-[3.5rem] object-cover shadow-2xl border-4 transition-all duration-700 ${selectedVoice.id === v.id ? 'border-indigo-500' : 'border-white'}`} alt={v.name} />
                  </div>
                  <div className="text-center space-y-4">
                    <h3 className="text-4xl font-black text-slate-900 tracking-tight">{v.name}</h3>
                    <div className="inline-block px-4 py-1.5 bg-indigo-50 text-indigo-600 rounded-full text-xs font-black uppercase tracking-[0.2em]">
                      {v.gender} Senior Specialist
                    </div>
                    <p className="text-slate-500 font-medium text-lg px-6 leading-relaxed">{v.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-col items-center gap-8">
            {errorMessage && (
              <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl border border-rose-100 font-bold animate-in zoom-in fade-in">
                {errorMessage}
              </div>
            )}
            <button
              onClick={startAssistant}
              className="group relative px-16 py-8 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-black text-3xl rounded-[2.5rem] shadow-2xl active:scale-95 transition-all flex items-center gap-6"
            >
              <div className="bg-white/20 p-4 rounded-3xl">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
              </div>
              Begin with {selectedVoice.name}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-12 max-w-4xl mx-auto py-10">
          <div className="bg-slate-950 rounded-[5rem] p-12 shadow-2xl relative min-h-[750px] flex flex-col justify-between overflow-hidden border border-slate-800">
            <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full blur-[160px] transition-all duration-1000 opacity-20 ${isCoachTalking ? 'bg-indigo-500 scale-125' : isUserSpeaking ? 'bg-emerald-500 scale-110' : 'bg-slate-700'}`}></div>

            <div className="relative z-10 flex flex-col items-center gap-10">
              <div className="flex flex-col items-center gap-4">
                <div className={`flex items-center gap-5 backdrop-blur-3xl px-10 py-4 rounded-full border transition-all duration-500 ${connectionStatus === 'ready' ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-white/5 border-white/10'}`}>
                  <div className={`w-3 h-3 rounded-full ${connectionStatus === 'ready' ? 'bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.5)] animate-pulse' : 'bg-amber-400 animate-ping'}`}></div>
                  <span className="text-white font-black text-xs uppercase tracking-[0.3em]">
                    {connectionStatus === 'connecting' ? 'Processing...' : isRecording ? 'Recording your voice...' : isCoachTalking ? `${selectedVoice.name} is speaking` : 'Coach is Ready'}
                  </span>
                </div>
              </div>

              <div className="relative">
                <img src={selectedVoice.image} className={`w-56 h-56 rounded-full border-4 object-cover transition-all duration-700 shadow-2xl ${isCoachTalking ? 'border-indigo-400 scale-105' : connectionStatus === 'ready' ? 'border-emerald-500/50 scale-100' : 'border-white/10 grayscale-[20%]'}`} alt={selectedVoice.name} />
                <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-64">
                  <AudioVisualizer isSpeaking={isUserSpeaking} isCoachTalking={isCoachTalking} volume={userVolume} />
                </div>
              </div>

              <div ref={transcriptContainerRef} className="w-full max-w-2xl space-y-8 h-[380px] overflow-y-auto pr-6 scrollbar-hide py-4 flex flex-col mt-4">
                {history.map((line, i) => (
                  <div key={i} className={`flex ${line.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2`}>
                    <div className={`p-6 rounded-[2.2rem] text-lg font-bold max-w-[85%] shadow-xl leading-relaxed ${line.role === 'user' ? 'bg-emerald-600/90 text-white rounded-br-none border border-emerald-500/30' : 'bg-white/10 text-white backdrop-blur-3xl border border-white/10 rounded-bl-none'}`}>
                      {line.text}
                    </div>
                  </div>
                ))}

                {currentUserPara && (
                  <div className="flex justify-end animate-in fade-in duration-300">
                    <div className="p-6 rounded-[2.2rem] text-lg font-bold max-w-[85%] bg-emerald-600/50 text-white rounded-br-none italic shadow-xl leading-relaxed border border-emerald-400/20">
                      {currentUserPara}
                      <span className="inline-block w-1.5 h-4 bg-emerald-300 ml-1 animate-pulse"></span>
                    </div>
                  </div>
                )}

                {currentCoachPara && (
                  <div className="flex justify-start animate-in fade-in duration-300">
                    <div className="p-6 rounded-[2.2rem] text-lg font-bold max-w-[85%] bg-indigo-500/20 text-white backdrop-blur-3xl border border-white/10 rounded-bl-none italic shadow-xl leading-relaxed">
                      {currentCoachPara}
                      <span className="inline-block w-1.5 h-4 bg-indigo-400 ml-1 animate-pulse"></span>
                    </div>
                  </div>
                )}

                {connectionStatus === 'connecting' && (
                  <div className="text-center pt-28 space-y-6">
                    <div className="flex justify-center gap-2">
                      <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                      <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                      <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce"></div>
                    </div>
                    <p className="text-slate-500 font-bold text-xl italic">G'day! Connecting to {selectedVoice.name}...</p>
                  </div>
                )}
              </div>
            </div>

            <div className="relative z-10 flex flex-col items-center pt-8 gap-6">
              {!isRecording ? (
                <button
                  disabled={connectionStatus === 'connecting' || isCoachTalking}
                  onClick={startRecording}
                  className="px-14 py-5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 text-white font-black text-xl rounded-full shadow-2xl active:scale-95 transition-all flex items-center gap-4"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                  Tap to Speak
                </button>
              ) : (
                <button
                  onClick={stopRecording}
                  className="px-14 py-5 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xl rounded-full shadow-2xl active:scale-95 transition-all flex items-center gap-4 animate-pulse"
                >
                  <div className="w-3 h-3 bg-white rounded-full"></div>
                  Finished Speaking
                </button>
              )}

              <button onClick={cleanup} className="text-slate-500 hover:text-white font-bold text-sm underline underline-offset-4">
                End Session
              </button>
            </div>
          </div>
          {lastResult && <div className="animate-in fade-in slide-in-from-top-12 duration-1000"><ScoreDisplay result={lastResult} /></div>}
        </div>
      )}
    </div>
  );
};

export default PracticeZone;
