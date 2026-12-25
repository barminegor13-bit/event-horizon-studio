export const BLACKHOLE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamForward;
uniform float uFov;

// Astrophysical parameters
uniform float uMass;          // Normalized Schwarzschild radius scale (0.6 .. 2.0)
uniform float uSpin;          // Kerr spin parameter a* (0.0 .. 0.998)
uniform float uDiskDensity;   // Accretion disk density (0.2 .. 2.2)
uniform float uDiskTemp;      // Disk emission intensity / temperature (0.4 .. 2.2)
uniform float uTurbulence;    // Swirl / plasma turbulence speed (0.1 .. 2.5)
uniform float uDoppler;       // Relativistic Doppler beaming strength (0.0 .. 1.6)
uniform float uLensing;       // Gravitational lensing multiplier (0.4 .. 1.8)
uniform float uJetIntensity;  // Relativistic polar jet intensity (0.0 .. 2.0)
uniform float uNebulaAmount;  // Background nebula richness (0.0 .. 1.5)
uniform float uWaveAge;       // Seconds since gravitational wave pulse (-1 if inactive)

// Palette uniforms
uniform vec3 uColorHot;       // Innermost plasma core
uniform vec3 uColorMid;       // Mid accretion disk
uniform vec3 uColorCool;      // Outer cooler filaments
uniform vec3 uColorJet;       // Polar relativistic jet tint
uniform vec3 uColorNebulaA;   // Deep space nebula primary
uniform vec3 uColorNebulaB;   // Deep space nebula secondary

#define PI 3.14159265359

// Fast high-quality 3D hash
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

// Smooth 3D value noise
float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);

  return mix(nxy0, nxy1, f.z);
}

// 4-octave FBM
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  const mat3 rot = mat3(
     0.80,  0.60,  0.00,
    -0.60,  0.80,  0.00,
     0.00,  0.00,  1.00
  );
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = rot * p * 2.05 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

// Crisp procedural star layer on unit sphere
vec3 starLayer(vec3 dir, float scale, float density, float brightness) {
  vec3 p = dir * scale;
  vec3 id = floor(p);
  vec3 f = fract(p) - 0.5;
  vec3 rnd = hash33(id);

  if (rnd.x < density) return vec3(0.0);

  vec3 offset = (rnd - 0.5) * 0.65;
  float d = length(f - offset);
  float size = mix(0.025, 0.085, rnd.y * rnd.y);
  float star = smoothstep(size, 0.0, d);
  star = pow(star, 2.2) * brightness * (0.5 + 0.5 * rnd.z);

  // Realistic stellar temperature tint (O/B blue -> G white -> K/M amber)
  vec3 tint = mix(vec3(0.65, 0.80, 1.0), vec3(1.0, 0.84, 0.62), rnd.y);
  tint = mix(tint, vec3(1.0), 0.35);
  return tint * star;
}

// Deep-space background: Milky Way band + volumetric nebulae + multi-scale stars
vec3 sampleSky(vec3 dir) {
  vec3 col = vec3(0.004, 0.006, 0.012);

  // Tilted galactic plane
  vec3 galDir = normalize(vec3(
    dir.x * 0.86 - dir.y * 0.51,
    dir.x * 0.51 + dir.y * 0.86,
    dir.z
  ));
  float band = exp(-abs(galDir.y) * 5.2);

  float n1 = fbm(galDir * 3.2 + vec3(1.4, -2.1, 0.8));
  float n2 = fbm(galDir * 6.5 - vec3(n1 * 1.4));
  float dust = smoothstep(0.35, 0.72, fbm(galDir * 9.0 + vec3(4.0, 1.2, -3.0)));

  vec3 nebula = mix(uColorNebulaA, uColorNebulaB, smoothstep(0.25, 0.78, n2));
  col += nebula * band * (0.28 + 0.85 * n1) * (1.0 - 0.65 * dust) * uNebulaAmount;
  col += uColorNebulaA * 0.08 * pow(n2, 2.5) * uNebulaAmount;

  // Multi-scale stars
  col += starLayer(dir, 95.0, 0.90, 1.8);
  col += starLayer(dir, 185.0, 0.94, 1.2);
  col += starLayer(dir, 340.0, 0.965, 0.75);

  return col;
}

// Evaluate volumetric accretion disk at point p
vec4 sampleAccretionDisk(vec3 p, vec3 rayDir, float rs) {
  float r = length(p.xz);
  float rIn = rs * (1.72 - 0.38 * uSpin);
  float rOut = rs * 6.6;

  if (r < rIn * 0.9 || r > rOut) return vec4(0.0);

  // Flared thin disk profile
  float normR = clamp((r - rIn) / (rOut - rIn), 0.0, 1.0);
  float halfHeight = rs * mix(0.045, 0.24, pow(normR, 1.35));
  float vertical = exp(-pow(p.y / halfHeight, 2.0) * 2.4);
  if (vertical < 0.005) return vec4(0.0);

  // Smooth inner & outer radial envelope
  float innerEdge = smoothstep(rIn * 0.96, rIn * 1.18, r);
  float outerEdge = pow(1.0 - normR, 1.55);
  float radialProfile = innerEdge * outerEdge;

  // Differential Keplerian shear + spiral filaments
  float angle = atan(p.z, p.x);
  float omega = (1.6 + 0.9 * uSpin) / pow(max(r / rs, 0.8), 1.35);
  float swirlAngle = angle + uTime * uTurbulence * omega * 0.65 + 4.2 * log(max(r / rs, 0.5));

  vec3 sampleCoord = vec3(
    cos(swirlAngle) * (r / rs) * 1.35,
    p.y * 4.0,
    sin(swirlAngle) * (r / rs) * 1.35
  );

  float f1 = fbm(sampleCoord * 1.45 + vec3(0.0, uTime * 0.12 * uTurbulence, 0.0));
  float f2 = fbm(sampleCoord * 3.1 - vec3(f1 * 1.3, 0.0, uTime * 0.18 * uTurbulence));

  // Concentric plasma rings + turbulent filament striations with high-contrast dark lanes
  float rings = 0.55 + 0.45 * sin(r / rs * 11.5 - f1 * 5.8 - uTime * uTurbulence * 0.9);
  float rawFilaments = smoothstep(0.24, 0.86, f1 * 0.58 + f2 * 0.55) * rings;
  float filaments = pow(rawFilaments, 1.45);

  float density = vertical * radialProfile * (0.14 + 1.25 * filaments) * uDiskDensity;

  // Relativistic Doppler beaming (prograde orbit around +Y)
  vec3 tangent = normalize(vec3(-p.z, 0.0, p.x));
  float beta = clamp(sqrt(0.45 * rs / max(r, rs * 1.05)) * (0.65 + 0.35 * uSpin), 0.0, 0.65);
  float cosTheta = dot(tangent, -rayDir);
  float dopplerFactor = pow(clamp(1.0 + beta * cosTheta * uDoppler, 0.35, 2.05), 2.1);

  // Temperature gradient + Doppler color shift
  float temp = pow(1.0 - normR, 1.45) * (0.65 + 0.65 * f2);
  float shiftedTemp = clamp(temp * (0.7 + 0.36 * dopplerFactor), 0.0, 1.25);

  vec3 diskCol = mix(uColorCool, uColorMid, smoothstep(0.08, 0.56, shiftedTemp));
  diskCol = mix(diskCol, uColorHot, smoothstep(0.62, 1.18, shiftedTemp));

  // Subtle hot blue-white boost on strongly approaching inner rim
  float blueBoost = smoothstep(1.35, 2.0, dopplerFactor) * pow(1.0 - normR, 1.6);
  diskCol += vec3(0.45, 0.68, 1.0) * blueBoost * 0.45;

  // Gravitational redshift near ISCO
  float gravRedshift = sqrt(clamp(1.0 - rs / max(r, rs * 1.02), 0.08, 1.0));

  vec3 emission = diskCol * density * dopplerFactor * gravRedshift * uDiskTemp * 0.98;
  return vec4(emission, density);
}

// Evaluate collimated relativistic polar jets along +/- Y
vec3 samplePolarJets(vec3 p, float rs) {
  if (uJetIntensity <= 0.005) return vec3(0.0);

  float ay = abs(p.y);
  if (ay < rs * 1.35 || ay > rs * 16.0) return vec3(0.0);

  float rXZ = length(p.xz);
  // Parabolic collimated magnetic funnel
  float jetRadius = rs * (0.10 + 0.14 * pow((ay - rs) / rs, 0.68));
  if (rXZ > jetRadius * 2.5) return vec3(0.0);

  float core = exp(-pow(rXZ / jetRadius, 2.0) * 3.4);
  float sheath = exp(-pow(rXZ / (jetRadius * 1.85), 2.0) * 1.8) * 0.35;
  float fadeY = smoothstep(rs * 1.35, rs * 2.4, ay) * exp(-(ay - rs) / (rs * 8.0));

  float angle = atan(p.z, p.x);
  float helix = sin(angle * 2.0 - ay * 1.8 / rs + uTime * uTurbulence * 4.5) * 0.5 + 0.5;
  float n = fbm(vec3(p.xz * 2.4 / rs, ay * 0.9 / rs - sign(p.y) * uTime * uTurbulence * 2.4));

  float intensity = (core + sheath) * fadeY * (0.35 + 0.85 * n * (0.55 + 0.45 * helix));
  vec3 col = mix(uColorJet, vec3(0.92, 0.96, 1.0), core * 0.5);
  return col * intensity * uJetIntensity * 0.28;
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  ndc.x *= aspect;

  float tanHalfFov = tan(radians(uFov) * 0.5);
  vec3 rayDir = normalize(
    uCamForward +
    ndc.x * tanHalfFov * uCamRight +
    ndc.y * tanHalfFov * uCamUp
  );

  vec3 pos = uCamPos;
  float rs = uMass; // Event horizon Schwarzschild radius
  float horizonR = rs * (1.0 - 0.12 * uSpin);

  // Subtle pixel jitter to eliminate any volumetric banding
  float jitter = hash13(vec3(gl_FragCoord.xy, fract(uTime) * 100.0)) - 0.5;

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;
  bool captured = false;
  float minR = 1e6;

  // Gravitational wave pulse radius
  float waveRadius = uWaveAge >= 0.0 ? uWaveAge * 8.5 + rs * 1.2 : -100.0;
  float waveStrength = uWaveAge >= 0.0 ? exp(-uWaveAge * 0.55) : 0.0;

  const int MAX_STEPS = 165;
  for (int i = 0; i < MAX_STEPS; i++) {
    float r = length(pos);
    minR = min(minR, r);

    // Event horizon capture
    if (r < horizonR) {
      captured = true;
      break;
    }

    // Escaped to deep space
    if (r > 38.0 && dot(pos, rayDir) > 0.0) {
      break;
    }

    // Adaptive step size: fine near photon sphere & disk plane
    float diskProximity = clamp(abs(pos.y) / (rs * 1.4), 0.12, 1.0);
    float dt = clamp(r * 0.052 * mix(0.48, 1.0, diskProximity), 0.024, 0.52);
    if (i == 0) dt *= (1.0 + jitter * 0.35);

    // Null geodesic gravitational deflection: a = -1.5 * rs * h^2 * p / r^5
    vec3 hVec = cross(pos, rayDir);
    float h2 = dot(hVec, hVec);
    float r2 = r * r;
    float r5 = r2 * r2 * r;
    vec3 accel = -1.5 * rs * h2 * pos / max(r5, 1e-4) * uLensing;

    // Subtle Kerr frame-dragging swirl around Y axis
    vec3 drag = cross(vec3(0.0, uSpin * 0.22 * rs * rs / max(r2 * r, 0.25), 0.0), rayDir);
    rayDir = normalize(rayDir + (accel + drag) * dt);

    // Interactive gravitational wave spacetime ripple (crisp refractive shell)
    if (waveStrength > 0.01) {
      float waveDist = abs(r - waveRadius);
      if (waveDist < 1.1) {
        float ripple = sin((r - waveRadius) * 7.0) * exp(-waveDist * waveDist * 3.0) * waveStrength;
        vec3 radial = pos / max(r, 1e-3);
        rayDir = normalize(rayDir + cross(radial, vec3(0.0, 1.0, 0.0)) * ripple * 0.085);
        accumLight += mix(uColorMid, uColorJet, 0.6) * abs(ripple) * 0.014 * transmittance;
      }
    }

    // Advance ray
    vec3 nextPos = pos + rayDir * dt;
    vec3 midPos = 0.5 * (pos + nextPos);

    // Volumetric accretion disk integration
    if (abs(midPos.y) < rs * 0.9 && r < rs * 7.2) {
      vec4 disk = sampleAccretionDisk(midPos, rayDir, rs);
      if (disk.a > 0.0005) {
        float stepAlpha = 1.0 - exp(-disk.a * dt * 1.55);
        accumLight += disk.rgb * dt * transmittance;
        transmittance *= (1.0 - stepAlpha * 0.82);
        if (transmittance < 0.015) break;
      }
    }

    // Relativistic polar jets
    if (uJetIntensity > 0.005) {
      vec3 jet = samplePolarJets(midPos, rs);
      accumLight += jet * dt * transmittance;
    }

    pos = nextPos;
  }

  // Razor-sharp photon ring glow ONLY for grazing rays that escape the event horizon
  if (!captured) {
    float photonSphere = rs * (1.46 - 0.14 * uSpin);
    float ringDist = abs(minR - photonSphere) / rs;
    float photonRing = exp(-ringDist * 36.0) * 0.65 + exp(-ringDist * 11.0) * 0.12;
    accumLight += mix(uColorMid, uColorHot, 0.72) * photonRing * uDiskTemp * transmittance;

    if (transmittance > 0.01) {
      vec3 sky = sampleSky(rayDir);
      accumLight += sky * transmittance;
    }
  }

  fragColor = vec4(max(accumLight, vec3(0.0)), 1.0);
}
`;
