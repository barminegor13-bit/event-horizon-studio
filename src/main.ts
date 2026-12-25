import './styles.css';
import { PRESETS, type SimulationParams } from './data/presets';
import { BlackHoleRenderer } from './engine/BlackHoleRenderer';
import { CameraController } from './engine/CameraController';
import { AudioEngine } from './engine/AudioEngine';
import { computeTelemetry } from './engine/Physics';
import { StudioHUD } from './ui/StudioHUD';

function cloneParams(p: SimulationParams): SimulationParams {
  return {
    ...p,
    colorHot: [...p.colorHot],
    colorMid: [...p.colorMid],
    colorCool: [...p.colorCool],
    colorJet: [...p.colorJet],
    colorNebulaA: [...p.colorNebulaA],
    colorNebulaB: [...p.colorNebulaB],
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(
  curr: [number, number, number],
  target: [number, number, number],
  t: number
): void {
  curr[0] = lerp(curr[0], target[0], t);
  curr[1] = lerp(curr[1], target[1], t);
  curr[2] = lerp(curr[2], target[2], t);
}

function bootstrap(): void {
  const canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  let renderer: BlackHoleRenderer;
  try {
    renderer = new BlackHoleRenderer(canvas);
  } catch (err) {
    hudRoot.innerHTML = `
      <div style="display:grid;place-items:center;height:100vh;padding:24px;text-align:center;color:#fff;font-family:sans-serif;">
        <div>
          <h1 style="margin-bottom:12px;">WebGL2 Required</h1>
          <p style="opacity:0.75;">${err instanceof Error ? err.message : 'Unable to initialize WebGL2 context.'}</p>
        </div>
      </div>
    `;
    return;
  }

  const camera = new CameraController(canvas);
  const audio = new AudioEngine();

  let activePresetIdx = 0;
  const currentParams = cloneParams(PRESETS[0].params);
  let targetParams = cloneParams(PRESETS[0].params);

  let simTime = 0;
  let paused = false;
  let waveAge = -1;

  // WebM video recorder state
  let recorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];

  const selectPreset = (idx: number) => {
    const preset = PRESETS[idx];
    if (!preset) return;
    activePresetIdx = idx;
    targetParams = cloneParams(preset.params);
    camera.setTarget(preset.camera.theta, preset.camera.phi, preset.camera.distance);
    hud.setActivePreset(idx, preset);
  };

  const triggerWave = () => {
    waveAge = 0;
    audio.triggerWavePulse();
  };

  const captureSnapshot = () => {
    const link = document.createElement('a');
    const name = PRESETS[activePresetIdx].id;
    link.download = `event-horizon-${name}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const toggleRecord = (): boolean => {
    if (recorder && recorder.state === 'recording') {
      recorder.stop();
      return false;
    }
    const stream = canvas.captureStream(60);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    recordedChunks = [];
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `event-horizon-${PRESETS[activePresetIdx].id}-${Date.now()}.webm`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    };
    recorder.start();
    return true;
  };

  const hud = new StudioHUD(hudRoot, {
    onSelectPreset: selectPreset,
    onParamChange: (key, value) => {
      (targetParams as unknown as Record<string, unknown>)[key] = value;
      (currentParams as unknown as Record<string, unknown>)[key] = value;
    },
    onQualityChange: (scale) => renderer.setQualityScale(scale),
    onResetPreset: () => selectPreset(activePresetIdx),
    onTriggerWave: triggerWave,
    onToggleAudio: () => audio.toggle(),
    onToggleAutoOrbit: () => {
      const next = !camera.isAutoOrbit();
      camera.setAutoOrbit(next);
      return next;
    },
    onTogglePause: () => {
      paused = !paused;
      return paused;
    },
    onCaptureSnapshot: captureSnapshot,
    onToggleRecord: toggleRecord,
  });

  // Apply initial preset
  selectPreset(0);

  // Global keyboard shortcuts
  window.addEventListener('keydown', async (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      triggerWave();
      hud.showToast('Gravitational Wave Pulse Emitted');
    } else if (e.code === 'KeyH') {
      hud.toggleHudVisibility();
    } else if (e.code === 'KeyP') {
      paused = !paused;
      hud.setPausedActive(paused);
      hud.showToast(paused ? 'Spacetime Frozen' : 'Spacetime Resumed');
    } else if (e.code === 'KeyC') {
      const next = !camera.isAutoOrbit();
      camera.setAutoOrbit(next);
      hud.setOrbitActive(next);
      hud.showToast(next ? 'Cinematic Autopilot Engaged' : 'Manual Orbit Control');
    } else if (e.code === 'KeyM') {
      const on = await audio.toggle();
      hud.setAudioActive(on);
      hud.showToast(on ? 'Cosmic Synth Audio Active' : 'Audio Muted');
    } else if (e.key >= '1' && e.key <= String(PRESETS.length)) {
      const idx = parseInt(e.key, 10) - 1;
      selectPreset(idx);
      hud.showToast(`Preset: ${PRESETS[idx].name}`);
    }
  });

  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  });

  // Main render loop with smooth parameter interpolation & telemetry throttling
  let lastNow = performance.now();
  let frameCount = 0;
  let fpsAccum = 0;
  let displayFps = 60;
  let telemetryTimer = 0;

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    if (!paused) {
      simTime += dt;
      if (waveAge >= 0) {
        waveAge += dt;
        if (waveAge > 5.5) waveAge = -1;
      }
    }

    // Smoothly interpolate parameters for fluid preset morphing
    const blend = 1.0 - Math.exp(-dt * 4.5);
    currentParams.mass = lerp(currentParams.mass, targetParams.mass, blend);
    currentParams.solarMasses = lerp(currentParams.solarMasses, targetParams.solarMasses, blend);
    currentParams.spin = lerp(currentParams.spin, targetParams.spin, blend);
    currentParams.diskDensity = lerp(currentParams.diskDensity, targetParams.diskDensity, blend);
    currentParams.diskTemp = lerp(currentParams.diskTemp, targetParams.diskTemp, blend);
    currentParams.turbulence = lerp(currentParams.turbulence, targetParams.turbulence, blend);
    currentParams.doppler = lerp(currentParams.doppler, targetParams.doppler, blend);
    currentParams.lensing = lerp(currentParams.lensing, targetParams.lensing, blend);
    currentParams.jetIntensity = lerp(currentParams.jetIntensity, targetParams.jetIntensity, blend);
    currentParams.nebulaAmount = lerp(currentParams.nebulaAmount, targetParams.nebulaAmount, blend);
    currentParams.bloomStrength = lerp(currentParams.bloomStrength, targetParams.bloomStrength, blend);
    currentParams.exposure = lerp(currentParams.exposure, targetParams.exposure, blend);
    currentParams.chromatic = lerp(currentParams.chromatic, targetParams.chromatic, blend);
    currentParams.fov = lerp(currentParams.fov, targetParams.fov, blend);

    lerpVec3(currentParams.colorHot, targetParams.colorHot, blend);
    lerpVec3(currentParams.colorMid, targetParams.colorMid, blend);
    lerpVec3(currentParams.colorCool, targetParams.colorCool, blend);
    lerpVec3(currentParams.colorJet, targetParams.colorJet, blend);
    lerpVec3(currentParams.colorNebulaA, targetParams.colorNebulaA, blend);
    lerpVec3(currentParams.colorNebulaB, targetParams.colorNebulaB, blend);

    const camState = camera.update(dt, simTime);
    renderer.render(simTime, waveAge, camState, currentParams);

    // FPS & Telemetry update (10 Hz)
    frameCount++;
    fpsAccum += dt;
    telemetryTimer += dt;
    if (fpsAccum >= 0.5) {
      displayFps = Math.round(frameCount / fpsAccum);
      frameCount = 0;
      fpsAccum = 0;
    }

    if (telemetryTimer >= 0.1) {
      telemetryTimer = 0;
      const telemetry = computeTelemetry(currentParams, camState.distance);
      audio.update(telemetry.observerDistRs, currentParams.spin, currentParams.turbulence);
      hud.updateTelemetry(telemetry, displayFps, audio.getEnergyLevel());
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
