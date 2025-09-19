
// From satellite.js library
export interface SatRec {
  [key: string]: any;
}

export interface UserLocation {
  latitude: number;
  longitude: number;
  height: number;
}

export interface SatellitePosition {
  azimuth: number;
  elevation: number;
  range: number;
  velocity: number;
  altitude: number;
}

export interface SatellitePass {
  startTime: number;
  endTime: number;
  maxElevationTime: number;
  maxElevation: number;
  startAzimuth: number;
  endAzimuth: number;
  isVisible: boolean;
}

export interface SatelliteData {
  satrec: SatRec;
  name: string;
}

export interface TrackedSatellite extends SatelliteData {
  position: SatellitePosition | null;
  nextPass: SatellitePass | null;
  isCurrentlyVisible: boolean;
}
