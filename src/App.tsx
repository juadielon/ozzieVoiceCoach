import React, { useState, useEffect } from 'react';
import PracticeZone from './components/PracticeZone';
import HistoryDashboard from './components/HistoryDashboard';
import { PracticeResult } from './types';

const App: React.FC = () => {
  const [history, setHistory] = useState<PracticeResult[]>([]);
  const [activeTab, setActiveTab] = useState<'practice' | 'history'>('practice');

  useEffect(() => {
    const saved = localStorage.getItem('ozzie_coach_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }
  }, []);

  const handleNewResult = (result: PracticeResult) => {
    setHistory(prev => {
      const updated = [...prev, result];
      localStorage.setItem('ozzie_coach_history', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <div className="min-h-screen bg-[#FAFBFF]">
      <header className="bg-white/80 backdrop-blur-xl border-b border-slate-100 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-24 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-200 rotate-3 transition-transform hover:rotate-0">
              <span className="font-black text-xl">AU</span>
            </div>
            <div>
              <h1 className="font-black text-2xl text-slate-950 tracking-tight leading-none">Ozzie Coach</h1>
              <p className="text-[11px] font-extrabold text-sky-500 uppercase tracking-[0.3em] mt-1.5">Accent Mastery Pro</p>
            </div>
          </div>
          
          <nav className="flex items-center gap-2 p-1.5 bg-slate-100/50 rounded-[1.5rem] border border-slate-200/50">
            <button
              onClick={() => setActiveTab('practice')}
              className={`px-8 py-2.5 rounded-2xl text-sm font-extrabold transition-all duration-300 ${
                activeTab === 'practice' 
                ? 'bg-white shadow-xl shadow-slate-200 text-sky-600 translate-y-[-1px]' 
                : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Practice
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-8 py-2.5 rounded-2xl text-sm font-extrabold transition-all duration-300 ${
                activeTab === 'history' 
                ? 'bg-white shadow-xl shadow-slate-200 text-sky-600 translate-y-[-1px]' 
                : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Progress
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto py-16">
        {activeTab === 'practice' ? (
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="mb-16 text-center space-y-4">
              <h2 className="text-5xl font-black text-slate-900 tracking-tighter">Your Journey to Fluency</h2>
              <p className="text-xl text-slate-500 max-w-2xl mx-auto font-medium leading-relaxed">
                Connect with professional Australian voice coaches for real-time accent training and phonetic analysis.
              </p>
            </div>
            <PracticeZone onNewResult={handleNewResult} />
          </div>
        ) : (
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-700 px-6">
            <HistoryDashboard history={history} />
          </div>
        )}
      </main>
      
      <footer className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-100 mt-20 text-center">
        <p className="text-slate-400 text-xs font-black uppercase tracking-[0.4em]">Powered by Gemini 2.5 Flash Native Audio</p>
      </footer>
    </div>
  );
};

export default App;