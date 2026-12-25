import type { SimulationParams } from '../data/presets';

export interface TelemetryData {
  schwarzschildRadiusStr: string;
  iscoRatio: number;
  iscoVelocityC: number;
  timeDilation: number;
  hawkingTempStr: string;
  observerDistRs: number;
}

const G = 6.6743e-11;
const C = 2.99792458e8;
const SOLAR_MASS_KG = 1.98847e30;
const AU_METERS = 1.495978707e11;

/**
 * Computes real relativistic observables from current simulation parameters
 * and observer orbital distance.
 */
export function computeTelemetry(
  params: SimulationParams,
  cameraDistance: number
): TelemetryData {
  // Effective mass scaled by user mass slider around preset's base solar mass
  const effectiveSolarMasses = params.solarMasses * (params.mass / 1.25);
  const massKg = effectiveSolarMasses * SOLAR_MASS_KG;

  // Schwarzschild radius Rs = 2GM / c^2
  const rsMeters = (2 * G * massKg) / (C * C);
  let schwarzschildRadiusStr: string;
  if (rsMeters > AU_METERS * 0.2) {
    schwarzschildRadiusStr = `${(rsMeters / AU_METERS).toFixed(2)} AU`;
  } else if (rsMeters > 1e6) {
    schwarzschildRadiusStr = `${(rsMeters / 1e6).toFixed(2)}M km`;
  } else {
    schwarzschildRadiusStr = `${(rsMeters / 1e3).toFixed(1)} km`;
  }

  // Prograde Kerr ISCO approximation (from 3.0 Rs at a*=0 down to 0.5 Rs at a*=1)
  const a = Math.min(0.998, Math.max(0, params.spin));
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const rIscoRg = 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
  const iscoRatio = rIscoRg * 0.5; // Convert from gravitational radius Rg to Rs

  // Relativistic orbital velocity at ISCO as fraction of c
  const iscoVelocityC = Math.min(0.99, 1 / (Math.pow(rIscoRg, 0.5) + a / rIscoRg));

  // Observer distance in Schwarzschild radii
  const observerDistRs = Math.max(1.05, cameraDistance / Math.max(params.mass, 0.2));

  // Gravitational time dilation factor dtau/dt = sqrt(1 - Rs / r)
  const timeDilation = Math.sqrt(Math.max(0.01, 1 - 1 / observerDistRs));

  // Hawking temperature T_H ~ 6.17e-8 / (M / M_sun) Kelvin
  const tHawking = 6.17e-8 / Math.max(effectiveSolarMasses, 1);
  const hawkingTempStr = `${tHawking.toExponential(2)} K`;

  return {
    schwarzschildRadiusStr,
    iscoRatio,
    iscoVelocityC,
    timeDilation,
    hawkingTempStr,
    observerDistRs,
  };
}
