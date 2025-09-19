import React from 'react';
import type { UserLocation } from '../types';

interface HeaderProps {
  searchTerm: string;
  onSearchChange: (term: string) => void;
  satelliteCount: number;
  userLocation: UserLocation | null;
  loadingMessage?: string;
}

const Header: React.FC<HeaderProps> = ({ searchTerm, onSearchChange, satelliteCount, userLocation, loadingMessage }) => {
  return (
    <header className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-20 py-4 px-4 sm:px-8">
      <div className="container mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="text-center sm:text-left">
          <h1 className="text-3xl font-bold text-white tracking-wider">
            SatTrack <span className="text-cyan-400">Live</span>
          </h1>
          <p className="text-sm text-slate-400">Tracking {satelliteCount} satellites</p>
          {userLocation && (
            <div className="flex items-center justify-center sm:justify-start text-xs text-slate-400 mt-1.5">
              <svg className="w-4 h-4 mr-1.5 text-cyan-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
              <span className="font-mono">
                {userLocation.latitude.toFixed(4)}, {userLocation.longitude.toFixed(4)}
              </span>
            </div>
          )}
           {loadingMessage && (
            <p className="text-sm text-cyan-400 animate-pulse mt-1">{loadingMessage}</p>
          )}
        </div>
        <div className="relative w-full sm:w-auto">
          <input
            type="text"
            placeholder="Search for a satellite..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full sm:w-64 bg-slate-800 text-white border border-slate-700 rounded-lg py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all"
          />
          <svg className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 transform -translate-y-1/2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>
    </header>
  );
};

export default Header;