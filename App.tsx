import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Header from './components/Header';
import SatelliteCard from './components/SatelliteCard';
import Loader from './components/Loader';
import InfoModal from './components/InfoModal';
import type { UserLocation, SatelliteData, TrackedSatellite, SatellitePass } from './types';

// This tells TypeScript that a 'satellite' object exists on the global window scope
declare var satellite: any;

const SATELLITE_GROUPS = [
  { name: "Brightest", url: "https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle" },
  { name: "Starlink", url: "https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle" },
];
const CORS_PROXY = "https://api.allorigins.win/raw?url=";

const App: React.FC = () => {
    const [loadingMessage, setLoadingMessage] = useState("Initializing...");
    const [error, setError] = useState<string | null>(null);
    const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
    const [allSatellites, setAllSatellites] = useState<SatelliteData[]>([]);
    const [trackedSatellites, setTrackedSatellites] = useState<TrackedSatellite[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [isInitialProcessingComplete, setIsInitialProcessingComplete] = useState(false);

    const [selectedSatellite, setSelectedSatellite] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const requestLocation = useCallback(() => {
        setError(null);
        setLoadingMessage("Requesting location access...");

        if (!navigator.geolocation) {
            setError("Geolocation is not supported by your browser.");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setUserLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    height: position.coords.altitude || 0,
                });
                setError(null);
            },
            (err) => {
                if (err.code === err.PERMISSION_DENIED) {
                    setError("Location access denied. We need your location to calculate satellite positions. Please enable location services in your browser settings and try again.");
                } else {
                    setError("Could not determine your location. Please ensure location services are enabled and try again.");
                }
            }
        );
    }, []);

    // 1. Get User Location
    useEffect(() => {
        if (!userLocation) {
            requestLocation();
        }
    }, [userLocation, requestLocation]);


    // 2. Fetch Satellite TLE Data
    useEffect(() => {
        if (!userLocation) return;
        
        const fetchTLEs = async () => {
            setLoadingMessage("Downloading satellite orbital data...");
            try {
                const tlePromises = SATELLITE_GROUPS.map(group => fetch(CORS_PROXY + group.url).then(res => {
                    if (!res.ok) throw new Error(`Failed to fetch TLE data from ${group.name}`);
                    return res.text();
                }));
                const tleDataArray = await Promise.all(tlePromises);
                
                let parsedSatellites: SatelliteData[] = [];
                tleDataArray.forEach(tleData => {
                    const lines = tleData.split('\n').map(line => line.trim());
                    for (let i = 0; i < lines.length - 2; i += 3) {
                        const name = lines[i];
                        const line1 = lines[i + 1];
                        const line2 = lines[i + 2];
                        if (name && line1 && line2) {
                            try {
                                const satrec = satellite.twoline2satrec(line1, line2);
                                parsedSatellites.push({ name, satrec });
                            } catch(e) { /* Ignore invalid TLEs */ }
                        }
                    }
                });
                
                const uniqueSatellites = Array.from(new Map(parsedSatellites.map(s => [s.name, s])).values());
                setAllSatellites(uniqueSatellites);
            } catch (err) {
                setError("Failed to download satellite data. Please check your internet connection or try again later.");
                console.error(err);
            }
        };

        fetchTLEs();
    }, [userLocation]);


    const calculateSatellitePass = useCallback((sat: SatelliteData, location: UserLocation): SatellitePass | null => {
        const now = new Date();
        const observerGd = {
            longitude: satellite.degreesToRadians(location.longitude),
            latitude: satellite.degreesToRadians(location.latitude),
            height: location.height / 1000
        };
        const threshold = 10;
        let passFound = false;
        let passData: SatellitePass = { startTime: 0, endTime: 0, maxElevationTime: 0, maxElevation: 0, startAzimuth: 0, endAzimuth: 0, isVisible: false };

        for (let i = 0; i < 24 * 60; i++) {
            const time = new Date(now.getTime() + i * 60 * 1000);
            const positionAndVelocity = satellite.propagate(sat.satrec, time);
            if (!positionAndVelocity || !positionAndVelocity.position) continue;
            
            const gmst = satellite.gstime(time);
            const positionEcf = satellite.eciToEcf(positionAndVelocity.position, gmst);
            const lookAngles = satellite.ecfToLookAngles(observerGd, positionEcf);
            const elevation = satellite.degreesFromRadians(lookAngles.elevation);

            if (elevation > threshold && !passFound) {
                passFound = true;
                passData = { ...passData, startTime: time.getTime(), startAzimuth: satellite.degreesFromRadians(lookAngles.azimuth) };
            } else if (elevation < threshold && passFound) {
                passData = { ...passData, endTime: time.getTime(), endAzimuth: satellite.degreesFromRadians(lookAngles.azimuth), isVisible: true };
                return passData;
            }

            if (passFound && elevation > passData.maxElevation) {
                passData = { ...passData, maxElevation: elevation, maxElevationTime: time.getTime() };
            }
        }
        return null;
    }, []);

    // 3. Initial pass calculation processing (non-blocking)
    useEffect(() => {
        if (allSatellites.length > 0 && userLocation) {
            let isCancelled = false;
            setIsInitialProcessingComplete(false);
            setTrackedSatellites([]);

            const processInitialPasses = async () => {
                const BATCH_SIZE = 20;
                let processedSatellites: TrackedSatellite[] = [];
                for (let i = 0; i < allSatellites.length; i += BATCH_SIZE) {
                    if (isCancelled) return;
                    
                    const batch = allSatellites.slice(i, i + BATCH_SIZE);
                    const currentProgress = Math.min(i + batch.length, allSatellites.length);
                    setLoadingMessage(`Calculating passes... (${currentProgress}/${allSatellites.length})`);
                    
                    const processedBatch = batch.map(sat => ({
                        ...sat,
                        position: null,
                        nextPass: calculateSatellitePass(sat, userLocation),
                        isCurrentlyVisible: false,
                    }));
                    
                    processedSatellites = [...processedSatellites, ...processedBatch];
                    setTrackedSatellites(processedSatellites);
                    
                    await new Promise(resolve => setTimeout(resolve, 20));
                }
                setIsInitialProcessingComplete(true);
            };
            processInitialPasses();
            return () => { isCancelled = true; };
        }
    }, [allSatellites, userLocation, calculateSatellitePass]);

    // 4. Set up live position updates and background pass recalculation
    useEffect(() => {
        if (!isInitialProcessingComplete || !userLocation) return;

        const positionInterval = setInterval(() => {
            const now = new Date();
            const nowMs = now.getTime();
            setTrackedSatellites(currentSatellites =>
                currentSatellites.map(sat => {
                    const positionAndVelocity = satellite.propagate(sat.satrec, now);
                    if (!positionAndVelocity || !positionAndVelocity.position || !positionAndVelocity.velocity) return sat;

                    const gmst = satellite.gstime(now);
                    const observerGd = {
                        longitude: satellite.degreesToRadians(userLocation.longitude),
                        latitude: satellite.degreesToRadians(userLocation.latitude),
                        height: userLocation.height / 1000
                    };
                    const positionEcf = satellite.eciToEcf(positionAndVelocity.position, gmst);
                    const lookAngles = satellite.ecfToLookAngles(observerGd, positionEcf);
                    const geodetic = satellite.eciToGeodetic(positionAndVelocity.position, gmst);

                    const newPosition = {
                        azimuth: satellite.degreesFromRadians(lookAngles.azimuth),
                        elevation: satellite.degreesFromRadians(lookAngles.elevation),
                        range: lookAngles.range,
                        altitude: geodetic.height,
                        velocity: Math.sqrt(Math.pow(positionAndVelocity.velocity.x, 2) + Math.pow(positionAndVelocity.velocity.y, 2) + Math.pow(positionAndVelocity.velocity.z, 2)),
                    };
                    
                    let nextPass = sat.nextPass;
                    if (nextPass && nowMs > nextPass.endTime) {
                        nextPass = null; // Invalidate pass for recalculation
                    }

                    return { ...sat, position: newPosition, isCurrentlyVisible: newPosition.elevation > 0, nextPass };
                })
            );
        }, 1000);

        const passRecalculationInterval = setInterval(() => {
            setTrackedSatellites(currentSatellites => {
                const satToUpdate = currentSatellites.find(s => s.nextPass === null);
                if (satToUpdate) {
                    const newPass = calculateSatellitePass(satToUpdate, userLocation);
                    return currentSatellites.map(s => s.name === satToUpdate.name ? { ...s, nextPass: newPass } : s);
                }
                return currentSatellites;
            });
        }, 5000); // Check every 5s for one satellite to update

        return () => {
            clearInterval(positionInterval);
            clearInterval(passRecalculationInterval);
        };
    }, [isInitialProcessingComplete, userLocation, calculateSatellitePass]);

    const filteredSatellites = useMemo(() => {
        return trackedSatellites.filter(s => 
            s.name.toLowerCase().includes(searchTerm.toLowerCase())
        ).sort((a,b) => {
            const aHasVisiblePass = a.nextPass?.isVisible ?? false;
            const bHasVisiblePass = b.nextPass?.isVisible ?? false;
            if (aHasVisiblePass && !bHasVisiblePass) return -1;
            if (!aHasVisiblePass && bHasVisiblePass) return 1;
            return (a.nextPass?.startTime ?? Infinity) - (b.nextPass?.startTime ?? Infinity);
        });
    }, [trackedSatellites, searchTerm]);

    const handleSelectSatellite = (name: string) => {
        setSelectedSatellite(name);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedSatellite(null);
    };

    const showInitialLoader = !userLocation || (allSatellites.length === 0 && !error);
    const processingMessage = allSatellites.length > 0 && !isInitialProcessingComplete ? loadingMessage : undefined;

    if (error && error.startsWith("Location access denied")) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-slate-900 text-white" style={{backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.1) 1px, transparent 0)' , backgroundSize: '20px 20px'}}>
                <div className="text-center p-8 bg-slate-800 rounded-lg shadow-lg max-w-md border border-slate-700">
                     <svg className="w-16 h-16 text-cyan-500 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                    <h2 className="text-2xl font-bold mb-4">Location Required</h2>
                    <p className="text-slate-300 mb-6">Location access was denied. Please grant location permission in your browser's site settings for this page to work.<br/><br/>You may need to reload the page after granting permission.</p>
                    <button onClick={() => window.location.reload()} className="bg-cyan-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-cyan-500 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-opacity-75">Reload Page</button>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center justify-center h-screen bg-slate-900 text-red-400">
                <div className="text-center p-8 bg-slate-800 rounded-lg shadow-lg">
                    <h2 className="text-2xl font-bold mb-4">Error</h2>
                    <p>{error}</p>
                </div>
            </div>
        );
    }
    
    if (showInitialLoader) {
        return <Loader message={loadingMessage} />;
    }

    return (
        <div className="min-h-screen bg-slate-900 text-white font-sans bg-fixed" style={{backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.1) 1px, transparent 0)' , backgroundSize: '20px 20px'}}>
            <Header 
              searchTerm={searchTerm} 
              onSearchChange={setSearchTerm} 
              satelliteCount={trackedSatellites.length} 
              userLocation={userLocation}
              loadingMessage={processingMessage}
            />
            <main className="container mx-auto p-4 sm:p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredSatellites.map(sat => (
                        <SatelliteCard key={sat.name} satellite={sat} onSelect={handleSelectSatellite} />
                    ))}
                </div>
                 {trackedSatellites.length === 0 && isInitialProcessingComplete && (
                    <div className="text-center py-16 text-slate-400">
                        <h3 className="text-2xl font-semibold">No Satellites Found</h3>
                        <p>Could not find any satellites to display. This might be due to an issue with the data source.</p>
                    </div>
                )}
            </main>
            <InfoModal 
              isOpen={isModalOpen}
              onClose={handleCloseModal}
              satelliteName={selectedSatellite}
            />
        </div>
    );
};

export default App;