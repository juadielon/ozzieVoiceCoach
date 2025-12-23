import React from 'react';
import { PracticeResult } from '../types';

interface ScoreDisplayProps {
  result: PracticeResult;
}

const ScoreDisplay: React.FC<ScoreDisplayProps> = ({ result }) => {
  return (
    <div className="bg-white rounded-[3.5rem] shadow-2xl shadow-slate-200 border border-slate-100 overflow-hidden">
      <div className="p-12 space-y-10">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-3xl font-extrabold text-slate-900 tracking-tight">Performance Summary</h3>
            <p className="text-slate-500 font-bold text-sm uppercase tracking-widest mt-1">Phonetic Transcription Analysis</p>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-24 h-24 rounded-[2rem] bg-sky-50 border-2 border-sky-100 flex items-center justify-center shadow-inner">
              <span className="text-4xl font-black text-sky-600">{result.accuracyScore}%</span>
            </div>
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mt-3">Accuracy</span>
          </div>
        </div>

        <div className="space-y-8">
          <div className="p-12 bg-slate-50/50 rounded-[3.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 w-2 h-full bg-indigo-500/20"></div>
            <p className="text-xs font-black text-slate-400 uppercase tracking-[0.25em] mb-8">Phrase Breakdown</p>
            
            <div className="text-3xl font-bold leading-[3.5rem] text-slate-800 tracking-tight flex flex-wrap gap-x-2">
              {result.words.map((word, idx) => {
                const borderColors = {
                  good: 'border-emerald-400',
                  average: 'border-amber-400',
                  poor: 'border-rose-400'
                };
                const textColors = {
                  good: 'text-slate-900',
                  average: 'text-slate-700',
                  poor: 'text-slate-600'
                };
                
                return (
                  <span key={idx} className="inline-block group relative">
                    <span className={`px-1 py-0.5 rounded-lg border-b-[5px] transition-all cursor-help group-hover:bg-white group-hover:shadow-lg ${borderColors[word.severity]} ${textColors[word.severity]}`}>
                      {word.word}
                    </span>
                    {word.phoneticFeedback && (
                      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-6 w-72 p-5 bg-slate-900 text-white text-[13px] rounded-3xl opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-30 shadow-2xl font-medium normal-case tracking-normal leading-relaxed">
                        <span className="block font-black mb-2 text-sky-400 uppercase text-[10px] tracking-widest">Phonetic Tip</span>
                        {word.phoneticFeedback}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 w-4 h-4 bg-slate-900 rotate-45"></div>
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
            <div className="space-y-4">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Target Phrase</p>
              <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100 min-h-[120px] flex items-center shadow-sm">
                <p className="text-slate-800 font-extrabold text-xl italic leading-relaxed">
                  "{result.referenceText}"
                </p>
              </div>
            </div>
            <div className="space-y-4">
              <p className="text-xs font-black text-indigo-500 uppercase tracking-widest">Coach's Guidance</p>
              <div className="bg-indigo-50/30 p-8 rounded-[2.5rem] border border-indigo-100 text-slate-700 font-bold leading-relaxed min-h-[120px] flex items-center shadow-sm">
                <p className="text-lg">{result.generalFeedback}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScoreDisplay;