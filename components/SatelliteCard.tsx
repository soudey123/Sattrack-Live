
import React, { useState, useEffect } from 'react';
import type { TrackedSatellite } from '../types';

interface SatelliteCardProps {
  satellite: TrackedSatellite;
  onSelect: (satelliteName: string) => void;
}

const formatNumber = (num: number | undefined | null, fractionDigits: number = 2): string => {
  if (num === null || typeof num === 'undefined') return 'N/A';
  return num.toFixed(fractionDigits);
};

const Countdown: React.FC<{ targetTime: number }> = ({ targetTime }) => {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date().getTime();
      const difference = targetTime - now;

      if (difference > 0) {
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);
        setTimeLeft(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
      } else {
        setTimeLeft('Passing now');
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [targetTime]);

  return <span className="font-mono">{timeLeft}</span>;
};

const SatelliteCard: React.FC<SatelliteCardProps> = ({ satellite, onSelect }) => {
  const { name, position, nextPass, isCurrentlyVisible } = satellite;
  const isVisible = position && position.elevation > 0;
  
  const cardBorderColor = isVisible ? 'border-cyan-400' : 'border-slate-700';

  return (
    <div className={`bg-slate-800/50 backdrop-blur-sm border ${cardBorderColor} rounded-lg p-4 flex flex-col justify-between transition-all duration-300 hover:shadow-lg hover:shadow-cyan-500/10 hover:border-cyan-500 transform hover:-translate-y-1`}>
      <div>
        <div className="flex justify-between items-start">
          <h3 className="font-bold text-lg text-white mb-2 truncate" title={name}>{name}</h3>
          <span className={`h-3 w-3 rounded-full mt-1.5 flex-shrink-0 ${isVisible ? 'bg-cyan-400 animate-pulse' : 'bg-slate-600'}`} title={isVisible ? 'Currently Visible' : 'Not Visible'}></span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-slate-300 mb-4">
          <div>Azimuth: <span className="font-mono text-white">{formatNumber(position?.azimuth)}°</span></div>
          <div>Elevation: <span className="font-mono text-white">{formatNumber(position?.elevation)}°</span></div>
          <div>Altitude: <span className="font-mono text-white">{formatNumber(position?.altitude, 0)} km</span></div>
          <div>Velocity: <span className="font-mono text-white">{formatNumber(position?.velocity, 0)} km/s</span></div>
        </div>
      </div>
      
      <div className="mt-auto">
        {nextPass && nextPass.isVisible ? (
          <div className="bg-slate-700/50 rounded p-3 text-center">
            <p className="text-xs text-cyan-400">Next Visible Pass In</p>
            <div className="text-2xl text-white">
              <Countdown targetTime={nextPass.startTime} />
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Max Elevation: {formatNumber(nextPass.maxElevation)}°
            </p>
          </div>
        ) : (
          <div className="bg-slate-700/50 rounded p-3 text-center h-[88px] flex items-center justify-center">
            <p className="text-sm text-slate-400">No visible pass soon</p>
          </div>
        )}
        <button 
          onClick={() => onSelect(name)}
          className="w-full mt-4 bg-cyan-600/20 text-cyan-300 py-2 rounded-md hover:bg-cyan-500/40 transition-colors text-sm font-semibold">
          Learn More
        </button>
      </div>
    </div>
  );
};

export default SatelliteCard;
