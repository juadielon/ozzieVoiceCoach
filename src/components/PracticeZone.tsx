
import React, { useState, useRef, useEffect } from 'react';
import { COACH_VOICES } from '../constants';
import { createLiveSession, decode, decodeAudioData, createPcmBlob } from '../geminiService';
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

  const coachTranscriptionRef = useRef("");
  const userTranscriptionRef = useRef("");
  const transcriptContainerRef = useRef<HTMLDivElement>(null);

  const currentSessionPromiseRef = useRef<Promise<any> | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const cleanup = () => {
    setConnectionStatus('idle');
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch (e) { }
      processorRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => { });
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => { });
      outputCtxRef.current = null;
    }
    sourcesRef.current.forEach(s => { try { s.stop(); } catch (e) { } });
    sourcesRef.current.clear();

    if (currentSessionPromiseRef.current) {
      currentSessionPromiseRef.current.then(session => {
        try { session.close(); } catch (e) { }
      }).catch(() => { });
      currentSessionPromiseRef.current = null;
    }

    setIsSessionActive(false);
    setIsCoachTalking(false);
    setIsUserSpeaking(false);
    setUserVolume(0);
    nextStartTimeRef.current = 0;
    setCurrentCoachPara("");
    setCurrentUserPara("");
    coachTranscriptionRef.current = "";
    userTranscriptionRef.current = "";
  };

  useEffect(() => {
    if (transcriptContainerRef.current) {
      transcriptContainerRef.current.scrollTop = transcriptContainerRef.current.scrollHeight;
    }
  }, [history, currentCoachPara, currentUserPara]);

  useEffect(() => {
    return () => cleanup();
  }, []);

  const startAssistant = async () => {
    cleanup();
    setErrorMessage(null);
    setIsSessionActive(true);
    setConnectionStatus('connecting');
    setHistory([]);
    setLastResult(null);

    try {
      const apiKey = import.meta.env.VITE_API_KEY || import.meta.env.API_KEY || import.meta.env.GEMINI_API_KEY || process.env.API_KEY || process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'undefined') {
        throw new Error("Gemini API Key is missing. Check your project configuration.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      await inputCtx.resume();
      await outputCtx.resume();

      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const sessionPromise = createLiveSession(apiKey, selectedVoice.voice, {
        onopen: () => {
          setConnectionStatus('ready');

          sessionPromise.then(session => {
            const nudge = new Float32Array(8000).fill(0);
            session.sendRealtimeInput({ media: createPcmBlob(nudge) });

            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);

              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              const rms = Math.sqrt(sum / inputData.length);
              setIsUserSpeaking(rms > 0.012);
              setUserVolume(rms);

              const pcmBlob = createPcmBlob(inputData);
              sessionPromise.then((s) => {
                try {
                  s.sendRealtimeInput({ media: pcmBlob });
                } catch (err) { }
              });
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
          });
        },
        onmessage: async (msg: any) => {
          const audioBase64 = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          if (audioBase64 && outputCtxRef.current) {
            setIsCoachTalking(true);

            if (userTranscriptionRef.current.trim()) {
              const text = userTranscriptionRef.current.trim();
              setHistory(prev => [...prev, { role: 'user', text }]);
              userTranscriptionRef.current = "";
              setCurrentUserPara("");
            }

            const ctx = outputCtxRef.current;
            const data = decode(audioBase64);
            const buffer = await decodeAudioData(data, ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);

            const startAt = Math.max(nextStartTimeRef.current, ctx.currentTime);
            source.start(startAt);
            nextStartTimeRef.current = startAt + buffer.duration;
            sourcesRef.current.add(source);

            source.onended = () => {
              sourcesRef.current.delete(source);
              if (sourcesRef.current.size === 0) setIsCoachTalking(false);
            };
          }

          if (msg.serverContent?.inputTranscription?.text) {
            userTranscriptionRef.current += (userTranscriptionRef.current ? " " : "") + msg.serverContent.inputTranscription.text;
            setCurrentUserPara(userTranscriptionRef.current);
          }
          if (msg.serverContent?.outputTranscription?.text) {
            coachTranscriptionRef.current += (coachTranscriptionRef.current ? " " : "") + msg.serverContent.outputTranscription.text;
            setCurrentCoachPara(coachTranscriptionRef.current);
          }

          if (msg.serverContent?.turnComplete) {
            if (coachTranscriptionRef.current.trim()) {
              const text = coachTranscriptionRef.current.trim();
              setHistory(prev => [...prev, { role: 'coach', text }]);
              coachTranscriptionRef.current = "";
              setCurrentCoachPara("");
            }
          }

          if (msg.toolCall) {
            for (const fc of msg.toolCall.functionCalls) {
              if (fc.name === 'report_pronunciation_metrics') {
                const result: PracticeResult = { id: crypto.randomUUID(), timestamp: Date.now(), ...fc.args };
                setLastResult(result);
                onNewResult(result);

                sessionPromise.then(s => {
                  try {
                    s.sendToolResponse({
                      functionResponses: { id: fc.id, name: fc.name, response: { result: "ok" } }
                    });
                  } catch (e) { }
                });
              }
            }
          }

          if (msg.serverContent?.interrupted) {
            sourcesRef.current.forEach(s => { try { s.stop(); } catch (e) { } });
            sourcesRef.current.clear();
            setIsCoachTalking(false);
            nextStartTimeRef.current = 0;
            if (coachTranscriptionRef.current.trim()) {
              setHistory(prev => [...prev, { role: 'coach', text: coachTranscriptionRef.current + " (interrupted)" }]);
            }
            coachTranscriptionRef.current = "";
            setCurrentCoachPara("");
          }
        },
        onclose: () => {
          cleanup();
        },
        onerror: (e: any) => {
          setErrorMessage("Network error. Your connection dropped or the API quota was exceeded.");
          cleanup();
        }
      });

      currentSessionPromiseRef.current = sessionPromise;

    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Connection failed.");
      setIsSessionActive(false);
      setConnectionStatus('idle');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6">
      {!isSessionActive ? (
        <div className="space-y-16 py-10">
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
                    {connectionStatus === 'connecting' ? 'Establishing Secure Link...' : connectionStatus === 'ready' && isCoachTalking ? `${selectedVoice.name} is speaking` : isUserSpeaking ? 'Coach is listening' : 'Link Established - Coach Ready'}
                  </span>
                </div>
                {connectionStatus === 'ready' && history.length === 0 && !currentCoachPara && (
                  <div className="text-emerald-400 text-[10px] font-black uppercase tracking-widest animate-bounce">Connection Secure • Voice Link Active</div>
                )}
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

            <div className="relative z-10 flex flex-col items-center pt-8">
              <button onClick={cleanup} className="px-14 py-5 bg-rose-500 hover:bg-rose-600 text-white font-black text-xl rounded-full shadow-2xl active:scale-95 transition-all">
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
