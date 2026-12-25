import { PRESETS, type Preset, type SimulationParams } from '../data/presets';
import type { TelemetryData } from '../engine/Physics';

export interface HUDCallbacks {
  onSelectPreset: (index: number) => void;
  onParamChange: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  onQualityChange: (scale: number) => void;
  onResetPreset: () => void;
  onTriggerWave: () => void;
  onToggleAudio: () => Promise<boolean>;
  onToggleAutoOrbit: () => boolean;
  onTogglePause: () => boolean;
  onCaptureSnapshot: () => void;
  onToggleRecord: () => boolean;
}

interface SliderConfig {
  key: keyof SimulationParams;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

const SLIDER_GROUPS: { title: string; items: SliderConfig[] }[] = [
  {
    title: 'Spacetime & Singularity',
    items: [
      { key: 'mass', label: 'Event Horizon Mass', min: 0.65, max: 1.9, step: 0.01, format: (v) => `${v.toFixed(2)} Rs` },
      { key: 'spin', label: 'Kerr Spin (a*)', min: 0.0, max: 0.998, step: 0.005, format: (v) => v.toFixed(3) },
      { key: 'lensing', label: 'Gravitational Lensing', min: 0.45, max: 1.75, step: 0.01, format: (v) => `${(v * 100).toFixed(0)}%` },
      { key: 'jetIntensity', label: 'Relativistic Polar Jets', min: 0.0, max: 2.0, step: 0.02, format: (v) => `${(v * 100).toFixed(0)}%` },
    ],
  },
  {
    title: 'Accretion Plasma',
    items: [
      { key: 'diskDensity', label: 'Disk Density', min: 0.2, max: 2.2, step: 0.02, format: (v) => v.toFixed(2) },
      { key: 'diskTemp', label: 'Luminosity / Temp', min: 0.4, max: 2.2, step: 0.02, format: (v) => `${(v * 100).toFixed(0)}%` },
      { key: 'turbulence', label: 'Orbital Turbulence', min: 0.1, max: 2.5, step: 0.02, format: (v) => `${v.toFixed(2)}x` },
      { key: 'doppler', label: 'Doppler Beaming', min: 0.0, max: 1.6, step: 0.02, format: (v) => `${(v * 100).toFixed(0)}%` },
    ],
  },
  {
    title: 'Optics & Cinematography',
    items: [
      { key: 'bloomStrength', label: 'HDR Bloom', min: 0.0, max: 1.6, step: 0.02, format: (v) => `${(v * 100).toFixed(0)}%` },
      { key: 'exposure', label: 'Exposure', min: 0.5, max: 1.8, step: 0.02, format: (v) => `${v.toFixed(2)} EV` },
      { key: 'chromatic', label: 'Chromatic Lens', min: 0.0, max: 1.5, step: 0.02, format: (v) => v.toFixed(2) },
      { key: 'nebulaAmount', label: 'Deep Space Nebula', min: 0.0, max: 1.5, step: 0.02, format: (v) => `${(v * 100).toFixed(0)}%` },
      { key: 'fov', label: 'Camera FOV', min: 34, max: 72, step: 1, format: (v) => `${v.toFixed(0)}°` },
    ],
  },
];

export class StudioHUD {
  private root: HTMLElement;
  private callbacks: HUDCallbacks;

  private designationEl!: HTMLElement;
  private taglineEl!: HTMLElement;
  private fpsEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private toastTimer: number | null = null;

  private deckEl!: HTMLElement;
  private audioBtn!: HTMLButtonElement;
  private orbitBtn!: HTMLButtonElement;
  private pauseBtn!: HTMLButtonElement;
  private recBtn!: HTMLButtonElement;
  private deckToggleBtn!: HTMLButtonElement;
  private eqBars: HTMLElement[] = [];

  private telemetryEls: Record<string, HTMLElement> = {};
  private presetBtns: HTMLButtonElement[] = [];
  private sliders = new Map<keyof SimulationParams, { input: HTMLInputElement; valEl: HTMLElement; format: (v: number) => string }>();

  constructor(root: HTMLElement, callbacks: HUDCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.build();
  }

  private build(): void {
    this.root.innerHTML = `
      <div class="brand-panel glass hud-element">
        <div class="brand-row">
          <span class="brand-orb"></span>
          <span class="brand-title">Event Horizon</span>
          <span class="brand-badge" id="hud-fps">60 FPS</span>
        </div>
        <div class="brand-designation" id="hud-designation"></div>
        <div class="brand-tagline" id="hud-tagline"></div>
      </div>

      <div class="action-bar glass hud-element">
        <button class="icon-btn accent-btn" id="btn-wave" title="Emit Gravitational Wave (Space)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3"/><path d="M12 2a10 10 0 0 1 10 10M12 6a6 6 0 0 1 6 6M2 12a10 10 0 0 1 10-10"/>
          </svg>
          <span class="btn-label">Gravity Wave</span>
        </button>
        <div class="bar-divider"></div>
        <button class="icon-btn" id="btn-audio" title="Cosmic Synth Audio (M)">
          <span class="eq-bars" id="eq-bars"><span></span><span></span><span></span></span>
          <span class="btn-label">Audio</span>
        </button>
        <button class="icon-btn active" id="btn-orbit" title="Cinematic Orbit (C)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" stroke-dasharray="4 3"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>
          </svg>
          <span class="btn-label">Orbit</span>
        </button>
        <button class="icon-btn" id="btn-pause" title="Pause Simulation (P)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
          </svg>
        </button>
        <div class="bar-divider"></div>
        <button class="icon-btn" id="btn-snap" title="Capture High-Res PNG">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>
          </svg>
        </button>
        <button class="icon-btn" id="btn-rec" title="Record WebM Video">
          <span class="rec-dot" style="display:none" id="rec-dot"></span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" id="rec-icon">
            <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>
          </svg>
        </button>
        <div class="bar-divider"></div>
        <button class="icon-btn active" id="btn-deck" title="Toggle Astrophysics Controls">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
            <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
            <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
          </svg>
        </button>
        <button class="icon-btn" id="btn-hide-hud" title="Hide HUD (H)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
          </svg>
        </button>
      </div>

      <aside class="control-deck glass hud-element" id="control-deck">
        <div class="deck-header">
          <span class="deck-title">Astrophysics Deck</span>
          <button class="deck-reset" id="btn-reset">RESET</button>
        </div>
        <div class="deck-scroll" id="deck-scroll"></div>
      </aside>

      <div class="telemetry-bar glass hud-element">
        <div class="telemetry-item">
          <span class="telemetry-key">Schwarzschild Rs</span>
          <span class="telemetry-val" id="tel-rs">--</span>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-key">ISCO Velocity</span>
          <span class="telemetry-val highlight" id="tel-isco">--</span>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-key">Time Dilation</span>
          <span class="telemetry-val" id="tel-dilation">--</span>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-key">Observer Dist</span>
          <span class="telemetry-val" id="tel-dist">--</span>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-key">Hawking Temp</span>
          <span class="telemetry-val" id="tel-hawking">--</span>
        </div>
      </div>

      <nav class="preset-dock glass hud-element" id="preset-dock"></nav>

      <div class="toast glass" id="hud-toast"></div>
      <button class="hud-restore-pill glass" id="btn-restore-hud">Show HUD [H]</button>
    `;

    this.designationEl = this.root.querySelector('#hud-designation')!;
    this.taglineEl = this.root.querySelector('#hud-tagline')!;
    this.fpsEl = this.root.querySelector('#hud-fps')!;
    this.toastEl = this.root.querySelector('#hud-toast')!;
    this.deckEl = this.root.querySelector('#control-deck')!;

    this.audioBtn = this.root.querySelector('#btn-audio')!;
    this.orbitBtn = this.root.querySelector('#btn-orbit')!;
    this.pauseBtn = this.root.querySelector('#btn-pause')!;
    this.recBtn = this.root.querySelector('#btn-rec')!;
    this.deckToggleBtn = this.root.querySelector('#btn-deck')!;
    this.eqBars = Array.from(this.root.querySelectorAll('#eq-bars span'));

    this.telemetryEls = {
      rs: this.root.querySelector('#tel-rs')!,
      isco: this.root.querySelector('#tel-isco')!,
      dilation: this.root.querySelector('#tel-dilation')!,
      dist: this.root.querySelector('#tel-dist')!,
      hawking: this.root.querySelector('#tel-hawking')!,
    };

    this.buildSliders();
    this.buildPresets();
    this.bindActions();

    // Start control deck collapsed on narrow viewports so the singularity stays unobstructed
    if (window.innerWidth < 1024) {
      this.deckEl.classList.add('collapsed');
      this.deckToggleBtn.classList.remove('active');
    }
  }

  private buildSliders(): void {
    const container = this.root.querySelector('#deck-scroll')!;

    for (const group of SLIDER_GROUPS) {
      const groupEl = document.createElement('div');
      groupEl.className = 'control-group';

      const title = document.createElement('div');
      title.className = 'group-label';
      title.textContent = group.title;
      groupEl.appendChild(title);

      for (const cfg of group.items) {
        const row = document.createElement('div');
        row.className = 'slider-row';

        const meta = document.createElement('div');
        meta.className = 'slider-meta';

        const label = document.createElement('span');
        label.className = 'slider-label';
        label.textContent = cfg.label;

        const valEl = document.createElement('span');
        valEl.className = 'slider-value';
        valEl.textContent = '--';

        meta.append(label, valEl);

        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(cfg.min);
        input.max = String(cfg.max);
        input.step = String(cfg.step);

        input.addEventListener('input', () => {
          const val = parseFloat(input.value);
          valEl.textContent = cfg.format(val);
          this.callbacks.onParamChange(cfg.key, val as never);
        });

        row.append(meta, input);
        groupEl.appendChild(row);
        this.sliders.set(cfg.key, { input, valEl, format: cfg.format });
      }

      container.appendChild(groupEl);
    }

    // Render Resolution Scale slider
    const perfGroup = document.createElement('div');
    perfGroup.className = 'control-group';
    perfGroup.innerHTML = `<div class="group-label">GPU Resolution</div>`;
    const row = document.createElement('div');
    row.className = 'slider-row';
    row.innerHTML = `
      <div class="slider-meta">
        <span class="slider-label">Raymarch Scale</span>
        <span class="slider-value" id="val-quality">100%</span>
      </div>
      <input type="range" id="input-quality" min="0.55" max="1.35" step="0.05" value="1.0" />
    `;
    const qInput = row.querySelector('#input-quality') as HTMLInputElement;
    const qVal = row.querySelector('#val-quality') as HTMLElement;
    qInput.addEventListener('input', () => {
      const s = parseFloat(qInput.value);
      qVal.textContent = `${Math.round(s * 100)}%`;
      this.callbacks.onQualityChange(s);
    });
    perfGroup.appendChild(row);
    container.appendChild(perfGroup);
  }

  private buildPresets(): void {
    const dock = this.root.querySelector('#preset-dock')!;
    PRESETS.forEach((preset, idx) => {
      const btn = document.createElement('button');
      btn.className = 'preset-btn';
      const [r, g, b] = preset.params.colorMid.map((c) => Math.round(c * 255));
      btn.innerHTML = `
        <span class="preset-swatch" style="background: rgb(${r},${g},${b}); box-shadow: 0 0 10px rgba(${r},${g},${b},0.8)"></span>
        <span>${preset.name}</span>
        <span class="preset-key">${idx + 1}</span>
      `;
      btn.addEventListener('click', () => this.callbacks.onSelectPreset(idx));
      dock.appendChild(btn);
      this.presetBtns.push(btn);
    });
  }

  private bindActions(): void {
    this.root.querySelector('#btn-wave')!.addEventListener('click', () => {
      this.callbacks.onTriggerWave();
      this.showToast('Gravitational Wave Pulse Emitted');
    });

    this.audioBtn.addEventListener('click', async () => {
      const on = await this.callbacks.onToggleAudio();
      this.setAudioActive(on);
      this.showToast(on ? 'Cosmic Synth Audio Active' : 'Audio Muted');
    });

    this.orbitBtn.addEventListener('click', () => {
      const on = this.callbacks.onToggleAutoOrbit();
      this.orbitBtn.classList.toggle('active', on);
      this.showToast(on ? 'Cinematic Autopilot Engaged' : 'Manual Orbit Control');
    });

    this.pauseBtn.addEventListener('click', () => {
      const paused = this.callbacks.onTogglePause();
      this.pauseBtn.classList.toggle('active', paused);
      this.showToast(paused ? 'Spacetime Frozen' : 'Spacetime Resumed');
    });

    this.root.querySelector('#btn-snap')!.addEventListener('click', () => {
      this.callbacks.onCaptureSnapshot();
      this.showToast('4K PNG Snapshot Saved');
    });

    this.recBtn.addEventListener('click', () => {
      const recording = this.callbacks.onToggleRecord();
      this.recBtn.classList.toggle('recording', recording);
      const dot = this.root.querySelector('#rec-dot') as HTMLElement;
      const icon = this.root.querySelector('#rec-icon') as HTMLElement;
      dot.style.display = recording ? 'inline-block' : 'none';
      icon.style.display = recording ? 'none' : 'inline-block';
      this.showToast(recording ? 'Recording WebM Video...' : 'Video Saved');
    });

    this.deckToggleBtn.addEventListener('click', () => {
      const collapsed = this.deckEl.classList.toggle('collapsed');
      this.deckToggleBtn.classList.toggle('active', !collapsed);
    });

    this.root.querySelector('#btn-reset')!.addEventListener('click', () => {
      this.callbacks.onResetPreset();
      this.showToast('Preset Parameters Restored');
    });

    this.root.querySelector('#btn-hide-hud')!.addEventListener('click', () => this.toggleHudVisibility());
    this.root.querySelector('#btn-restore-hud')!.addEventListener('click', () => this.toggleHudVisibility());
  }

  public toggleHudVisibility(): void {
    this.root.classList.toggle('hud-hidden');
  }

  public setAudioActive(active: boolean): void {
    this.audioBtn.classList.toggle('active', active);
    if (!active) {
      this.eqBars.forEach((b) => (b.style.height = '4px'));
    }
  }

  public setOrbitActive(active: boolean): void {
    this.orbitBtn.classList.toggle('active', active);
  }

  public setPausedActive(paused: boolean): void {
    this.pauseBtn.classList.toggle('active', paused);
  }

  public setActivePreset(index: number, preset: Preset): void {
    this.presetBtns.forEach((btn, i) => btn.classList.toggle('active', i === index));
    this.designationEl.textContent = preset.designation;
    this.taglineEl.textContent = preset.tagline;

    // Tint CSS accent dynamically to match preset palette
    const [r, g, b] = preset.params.colorMid.map((c) => Math.round(c * 255));
    document.documentElement.style.setProperty('--accent', `rgb(${r}, ${g}, ${b})`);
    document.documentElement.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.4)`);

    this.syncSliders(preset.params);
  }

  public syncSliders(params: SimulationParams): void {
    for (const [key, ctrl] of this.sliders.entries()) {
      const val = params[key];
      if (typeof val === 'number') {
        ctrl.input.value = String(val);
        ctrl.valEl.textContent = ctrl.format(val);
      }
    }
  }

  public updateTelemetry(t: TelemetryData, fps: number, audioEnergy: number): void {
    this.fpsEl.textContent = `${fps} FPS`;
    this.telemetryEls.rs.textContent = t.schwarzschildRadiusStr;
    this.telemetryEls.isco.textContent = `${(t.iscoVelocityC * 100).toFixed(1)}% c`;
    this.telemetryEls.dilation.textContent = `${t.timeDilation.toFixed(4)}x`;
    this.telemetryEls.dist.textContent = `${t.observerDistRs.toFixed(2)} Rs`;
    this.telemetryEls.hawking.textContent = t.hawkingTempStr;

    if (audioEnergy > 0.001) {
      const base = Math.min(1, audioEnergy * 2.4);
      this.eqBars[0].style.height = `${4 + base * 8}px`;
      this.eqBars[1].style.height = `${5 + base * 10}px`;
      this.eqBars[2].style.height = `${3 + base * 7}px`;
    }
  }

  public showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 1800);
  }
}
