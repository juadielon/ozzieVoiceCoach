
import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  isSpeaking: boolean;
  isCoachTalking: boolean;
  volume?: number; // Normalized 0-1
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ isSpeaking, isCoachTalking, volume = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const bars = useRef<number[]>(new Array(40).fill(0));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      const barWidth = width / bars.current.length - 2;
      
      // Update bars based on current state
      bars.current = bars.current.map((v, i) => {
        let target = 5; // Base height
        if (isCoachTalking) {
          // Simulated coach wave if no granular data
          target = 10 + Math.random() * 40;
        } else if (isSpeaking) {
          // Use volume prop for user
          target = 10 + (volume * 80) + Math.random() * 20;
        }
        
        // Smooth transition (interpolation)
        return v + (target - v) * 0.2;
      });

      // Draw bars
      bars.current.forEach((v, i) => {
        const x = i * (barWidth + 2);
        const y = height / 2 - v / 2;
        
        const gradient = ctx.createLinearGradient(0, y, 0, y + v);
        if (isCoachTalking) {
          gradient.addColorStop(0, '#6366f1'); // Indigo
          gradient.addColorStop(1, '#a855f7'); // Purple
        } else if (isSpeaking) {
          gradient.addColorStop(0, '#10b981'); // Emerald
          gradient.addColorStop(1, '#34d399'); // Emerald light
        } else {
          gradient.addColorStop(0, '#475569'); // Slate
          gradient.addColorStop(1, '#1e293b'); // Slate dark
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        // Rounded caps for bars
        ctx.roundRect(x, y, barWidth, v, 4);
        ctx.fill();
      });

      animationRef.current = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationRef.current);
  }, [isSpeaking, isCoachTalking, volume]);

  return (
    <div className="w-full h-24 flex items-center justify-center">
      <canvas 
        ref={canvasRef} 
        width={400} 
        height={100} 
        className="w-full h-full max-w-md"
      />
    </div>
  );
};

export default AudioVisualizer;
