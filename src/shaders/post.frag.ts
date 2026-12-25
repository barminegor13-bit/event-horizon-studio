export const BRIGHTPASS_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform float uThreshold;

void main() {
  vec3 col = texture(uScene, vUv).rgb;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float knee = 0.35;
  float soft = clamp((lum - uThreshold + knee) / (2.0 * knee), 0.0, 1.0);
  soft = soft * soft;
  float contrib = max(lum - uThreshold, soft * knee) / max(lum, 1e-4);
  fragColor = vec4(col * max(contrib, 0.0), 1.0);
}
`;

export const BLUR_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uInput;
uniform vec2 uDirection;

void main() {
  // 9-tap separable Gaussian kernel
  vec3 sum = texture(uInput, vUv).rgb * 0.22702703;
  sum += texture(uInput, vUv + uDirection * 1.38461538).rgb * 0.31621622;
  sum += texture(uInput, vUv - uDirection * 1.38461538).rgb * 0.31621622;
  sum += texture(uInput, vUv + uDirection * 3.23076923).rgb * 0.07027027;
  sum += texture(uInput, vUv - uDirection * 3.23076923).rgb * 0.07027027;
  fragColor = vec4(sum, 1.0);
}
`;

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
uniform float uExposure;
uniform float uChromatic;
uniform float uTime;

// Narkowicz ACES Filmic Tone Mapping
vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 centered = vUv - 0.5;
  float dist = length(centered);

  // Subtle lens chromatic aberration toward screen edges
  vec2 caOffset = centered * dist * uChromatic * 0.012;
  vec3 scene;
  scene.r = texture(uScene, vUv + caOffset).r;
  scene.g = texture(uScene, vUv).g;
  scene.b = texture(uScene, vUv - caOffset).b;

  vec3 bloom = texture(uBloom, vUv).rgb;

  // Subtle horizontal anamorphic lens streak from bright core
  vec3 anamorphic = (
    texture(uBloom, vUv + vec2(0.035, 0.0)).rgb +
    texture(uBloom, vUv - vec2(0.035, 0.0)).rgb +
    texture(uBloom, vUv + vec2(0.075, 0.0)).rgb * 0.5 +
    texture(uBloom, vUv - vec2(0.075, 0.0)).rgb * 0.5
  ) * 0.14 * vec3(0.85, 0.92, 1.15);

  vec3 hdr = scene + (bloom + anamorphic) * uBloomStrength;

  // Exposure + ACES filmic tone mapping
  vec3 mapped = acesFilm(hdr * uExposure);

  // Cinematic vignette
  float vignette = 1.0 - smoothstep(0.45, 1.15, dist * 1.18);
  mapped *= mix(0.68, 1.0, vignette);

  // Micro film grain to prevent gradient banding
  float grain = (hash12(gl_FragCoord.xy + fract(uTime) * 37.0) - 0.5) * 0.012;
  mapped = clamp(mapped + grain, 0.0, 1.0);

  // Gamma correction
  mapped = pow(mapped, vec3(1.0 / 2.2));

  fragColor = vec4(mapped, 1.0);
}
`;
