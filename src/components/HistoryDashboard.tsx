import React from 'react';
import { PracticeResult } from '../types';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface HistoryDashboardProps {
  history: PracticeResult[];
}

const HistoryDashboard: React.FC<HistoryDashboardProps> = ({ history }) => {
  const chartData = history.slice(-10).map((attempt, idx) => ({
    attempt: idx + 1,
    score: attempt.accuracyScore,
  }));

  if (history.length === 0) return <div className="text-center py-20 text-slate-400">No history yet.</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-100">
        <h3 className="font-bold mb-4">Improvement Trend</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="attempt" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Area type="monotone" dataKey="score" stroke="#0ea5e9" fill="#e0f2fe" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-100 divide-y">
        {history.slice().reverse().map(attempt => (
          <div key={attempt.id} className="p-4 flex justify-between items-center">
            <div>
              <div className="font-bold">{attempt.referenceText}</div>
              <div className="text-xs text-slate-400">{new Date(attempt.timestamp).toLocaleString()}</div>
            </div>
            <div className="font-black text-sky-600">{attempt.accuracyScore}%</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HistoryDashboard;