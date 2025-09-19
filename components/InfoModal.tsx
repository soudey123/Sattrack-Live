
import React, { useState, useEffect } from 'react';
import { getSatelliteInfo } from '../services/geminiService';

interface InfoModalProps {
  satelliteName: string | null;
  isOpen: boolean;
  onClose: () => void;
}

const InfoModal: React.FC<InfoModalProps> = ({ satelliteName, isOpen, onClose }) => {
  const [info, setInfo] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && satelliteName) {
      setIsLoading(true);
      setInfo('');
      const fetchInfo = async () => {
        const result = await getSatelliteInfo(satelliteName);
        setInfo(result);
        setIsLoading(false);
      };
      fetchInfo();
    }
  }, [isOpen, satelliteName]);

  if (!isOpen) {
    return null;
  }

  return (
    <div 
        className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50 transition-opacity"
        onClick={onClose}
    >
      <div 
        className="bg-slate-800 text-white rounded-lg shadow-xl p-6 m-4 max-w-lg w-full border border-slate-700 transform transition-all"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center border-b border-slate-700 pb-3 mb-4">
          <h2 className="text-2xl font-bold text-cyan-400">{satelliteName}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>
        
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400"></div>
              <p className="ml-3 text-slate-300">Fetching info from Gemini...</p>
          </div>
        ) : (
          <div className="text-slate-300 leading-relaxed max-h-80 overflow-y-auto">
            <p>{info}</p>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-700 text-right">
          <button 
            onClick={onClose}
            className="bg-slate-700 text-white py-2 px-4 rounded-md hover:bg-slate-600 transition-colors font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default InfoModal;
