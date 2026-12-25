export interface SimulationParams {
  mass: number;          // Normalized Schwarzschild scale (0.6 .. 2.0)
  solarMasses: number;   // Physical mass in solar masses for telemetry
  spin: number;          // Kerr spin parameter a* (0 .. 0.998)
  diskDensity: number;   // Accretion disk density (0.2 .. 2.2)
  diskTemp: number;      // Disk emission intensity (0.4 .. 2.2)
  turbulence: number;    // Plasma orbital turbulence speed (0.1 .. 2.5)
  doppler: number;       // Relativistic Doppler beaming (0.0 .. 1.6)
  lensing: number;       // Gravitational lensing strength (0.4 .. 1.8)
  jetIntensity: number;  // Relativistic polar jets (0.0 .. 2.0)
  nebulaAmount: number;  // Background nebula richness (0.0 .. 1.5)
  bloomStrength: number; // HDR bloom strength (0.0 .. 1.8)
  exposure: number;      // Camera exposure (0.4 .. 2.0)
  chromatic: number;     // Lens chromatic aberration (0.0 .. 1.5)
  fov: number;           // Vertical FOV degrees (32 .. 75)
  colorHot: [number, number, number];
  colorMid: [number, number, number];
  colorCool: [number, number, number];
  colorJet: [number, number, number];
  colorNebulaA: [number, number, number];
  colorNebulaB: [number, number, number];
}

export interface Preset {
  id: string;
  name: string;
  designation: string;
  tagline: string;
  camera: {
    theta: number;
    phi: number;
    distance: number;
  };
  params: SimulationParams;
}

export const PRESETS: Preset[] = [
  {
    id: 'gargantua',
    name: 'Gargantua',
    designation: 'KERR-998 // SUPERMASSIVE',
    tagline: 'Extreme-spin golden accretion disk with pronounced gravitational lensing',
    camera: { theta: 0.35, phi: 1.38, distance: 12.8 },
    params: {
      mass: 1.25,
      solarMasses: 1.0e8,
      spin: 0.92,
      diskDensity: 1.25,
      diskTemp: 1.08,
      turbulence: 0.85,
      doppler: 1.05,
      lensing: 1.05,
      jetIntensity: 0.0,
      nebulaAmount: 0.65,
      bloomStrength: 0.44,
      exposure: 0.96,
      chromatic: 0.45,
      fov: 50,
      colorHot: [1.0, 0.96, 0.86],
      colorMid: [1.0, 0.62, 0.22],
      colorCool: [0.58, 0.16, 0.04],
      colorJet: [0.45, 0.72, 1.0],
      colorNebulaA: [0.16, 0.22, 0.42],
      colorNebulaB: [0.42, 0.22, 0.14],
    },
  },
  {
    id: 'sagittarius-a',
    name: 'Sagittarius A*',
    designation: 'MILKY WAY CORE // 4.3M M☉',
    tagline: 'Turbulent crimson-amber plasma embedded in the dense galactic nucleus',
    camera: { theta: 1.1, phi: 1.28, distance: 12.0 },
    params: {
      mass: 1.15,
      solarMasses: 4.3e6,
      spin: 0.75,
      diskDensity: 1.42,
      diskTemp: 1.04,
      turbulence: 1.35,
      doppler: 0.95,
      lensing: 1.0,
      jetIntensity: 0.12,
      nebulaAmount: 1.15,
      bloomStrength: 0.48,
      exposure: 0.95,
      chromatic: 0.55,
      fov: 52,
      colorHot: [1.0, 0.92, 0.76],
      colorMid: [0.98, 0.36, 0.10],
      colorCool: [0.42, 0.05, 0.06],
      colorJet: [1.0, 0.52, 0.25],
      colorNebulaA: [0.45, 0.16, 0.18],
      colorNebulaB: [0.22, 0.12, 0.36],
    },
  },
  {
    id: 'm87-quasar',
    name: 'M87* Quasar',
    designation: 'VIRGO A // 6.5B M☉',
    tagline: 'Colossal active galactic nucleus firing collimated relativistic polar jets',
    camera: { theta: -0.55, phi: 1.24, distance: 15.2 },
    params: {
      mass: 1.42,
      solarMasses: 6.5e9,
      spin: 0.96,
      diskDensity: 1.12,
      diskTemp: 1.12,
      turbulence: 1.05,
      doppler: 1.15,
      lensing: 1.12,
      jetIntensity: 1.35,
      nebulaAmount: 0.75,
      bloomStrength: 0.52,
      exposure: 0.94,
      chromatic: 0.65,
      fov: 54,
      colorHot: [0.96, 0.98, 1.0],
      colorMid: [0.46, 0.72, 1.0],
      colorCool: [0.16, 0.20, 0.62],
      colorJet: [0.38, 0.76, 1.0],
      colorNebulaA: [0.12, 0.24, 0.52],
      colorNebulaB: [0.34, 0.14, 0.48],
    },
  },
  {
    id: 'cygnus-x1',
    name: 'Cygnus X-1',
    designation: 'X-RAY BINARY // 21.2 M☉',
    tagline: 'Super-heated cyan-violet X-ray corona with extreme Doppler beaming',
    camera: { theta: 2.2, phi: 1.42, distance: 11.6 },
    params: {
      mass: 1.05,
      solarMasses: 21.2,
      spin: 0.99,
      diskDensity: 1.28,
      diskTemp: 1.12,
      turbulence: 1.65,
      doppler: 1.42,
      lensing: 1.08,
      jetIntensity: 0.65,
      nebulaAmount: 0.9,
      bloomStrength: 0.5,
      exposure: 0.94,
      chromatic: 0.72,
      fov: 48,
      colorHot: [0.92, 1.0, 1.0],
      colorMid: [0.18, 0.85, 0.96],
      colorCool: [0.32, 0.12, 0.68],
      colorJet: [0.45, 0.95, 1.0],
      colorNebulaA: [0.08, 0.34, 0.46],
      colorNebulaB: [0.38, 0.12, 0.52],
    },
  },
  {
    id: 'quantum-void',
    name: 'Aether Void',
    designation: 'SINGULARITY // EXPERIMENTAL',
    tagline: 'Emerald-amethyst gravitational lens with ethereal photon sphere resonance',
    camera: { theta: -1.4, phi: 1.33, distance: 13.2 },
    params: {
      mass: 1.32,
      solarMasses: 2.4e7,
      spin: 0.84,
      diskDensity: 1.08,
      diskTemp: 1.06,
      turbulence: 0.72,
      doppler: 0.88,
      lensing: 1.24,
      jetIntensity: 0.35,
      nebulaAmount: 1.25,
      bloomStrength: 0.48,
      exposure: 0.96,
      chromatic: 0.6,
      fov: 50,
      colorHot: [0.88, 1.0, 0.94],
      colorMid: [0.14, 0.88, 0.64],
      colorCool: [0.36, 0.12, 0.58],
      colorJet: [0.22, 0.96, 0.74],
      colorNebulaA: [0.08, 0.36, 0.32],
      colorNebulaB: [0.34, 0.10, 0.46],
    },
  },
];
