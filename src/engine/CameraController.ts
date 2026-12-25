export interface CameraState {
  position: [number, number, number];
  right: [number, number, number];
  up: [number, number, number];
  forward: [number, number, number];
  distance: number;
  theta: number;
  phi: number;
}

export class CameraController {
  private theta = 0.35;
  private phi = 1.38;
  private distance = 11.2;

  private targetTheta = 0.35;
  private targetPhi = 1.38;
  private targetDistance = 11.2;

  private isDragging = false;
  private lastX = 0;
  private lastY = 0;
  private autoOrbit = true;
  private keys = new Set<string>();

  private readonly minDistance = 3.2;
  private readonly maxDistance = 26.0;
  private readonly minPhi = 0.14;
  private readonly maxPhi = Math.PI - 0.14;

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.isDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      this.targetTheta -= dx * 0.0055;
      this.targetPhi = this.clamp(this.targetPhi - dy * 0.0048, this.minPhi, this.maxPhi);
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const zoomFactor = Math.exp(e.deltaY * 0.0011);
        this.targetDistance = this.clamp(
          this.targetDistance * zoomFactor,
          this.minDistance,
          this.maxDistance
        );
      },
      { passive: false }
    );

    canvas.addEventListener('dblclick', () => {
      this.setTarget(0.35, 1.38, 11.2);
    });

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  public setTarget(theta: number, phi: number, distance: number): void {
    this.targetTheta = theta;
    this.targetPhi = this.clamp(phi, this.minPhi, this.maxPhi);
    this.targetDistance = this.clamp(distance, this.minDistance, this.maxDistance);
  }

  public setAutoOrbit(enabled: boolean): void {
    this.autoOrbit = enabled;
  }

  public isAutoOrbit(): boolean {
    return this.autoOrbit;
  }

  public update(dt: number, time: number): CameraState {
    // WASD / Arrow smooth flight
    const orbitSpeed = 1.15 * dt;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.targetTheta -= orbitSpeed;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.targetTheta += orbitSpeed;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      this.targetDistance = this.clamp(this.targetDistance - 6.0 * dt, this.minDistance, this.maxDistance);
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      this.targetDistance = this.clamp(this.targetDistance + 6.0 * dt, this.minDistance, this.maxDistance);
    }

    // Cinematic gentle autopilot drift
    if (this.autoOrbit && !this.isDragging) {
      this.targetTheta += dt * 0.085;
      const gentleNod = Math.sin(time * 0.16) * 0.045;
      this.targetPhi = this.clamp(this.targetPhi + gentleNod * dt, this.minPhi + 0.15, this.maxPhi - 0.15);
    }

    // Exponential damping for buttery motion
    const damp = 1.0 - Math.exp(-dt * 6.5);
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;
    this.distance += (this.targetDistance - this.distance) * damp;

    const sinPhi = Math.sin(this.phi);
    const cosPhi = Math.cos(this.phi);
    const sinTheta = Math.sin(this.theta);
    const cosTheta = Math.cos(this.theta);

    const pos: [number, number, number] = [
      this.distance * sinPhi * sinTheta,
      this.distance * cosPhi,
      this.distance * sinPhi * cosTheta,
    ];

    // Look at origin (0, 0, 0)
    const forward = this.normalize([-pos[0], -pos[1], -pos[2]]);
    const worldUp: [number, number, number] = [0, 1, 0];
    const right = this.normalize(this.cross(forward, worldUp));
    const up = this.normalize(this.cross(right, forward));

    return {
      position: pos,
      right,
      up,
      forward,
      distance: this.distance,
      theta: this.theta,
      phi: this.phi,
    };
  }

  private clamp(v: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, v));
  }

  private cross(a: [number, number, number], b: [number, number, number]): [number, number, number] {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }

  private normalize(v: [number, number, number]): [number, number, number] {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }
}
