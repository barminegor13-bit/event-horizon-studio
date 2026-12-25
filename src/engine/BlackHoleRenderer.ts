import { FULLSCREEN_VERT } from '../shaders/fullscreen.vert';
import { BLACKHOLE_FRAG } from '../shaders/blackhole.frag';
import { BRIGHTPASS_FRAG, BLUR_FRAG, COMPOSITE_FRAG } from '../shaders/post.frag';
import type { SimulationParams } from '../data/presets';
import type { CameraState } from './CameraController';

interface FramebufferTarget {
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

export class BlackHoleRenderer {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private vao: WebGLVertexArrayObject;

  private sceneProg: WebGLProgram;
  private brightProg: WebGLProgram;
  private blurProg: WebGLProgram;
  private compositeProg: WebGLProgram;

  private sceneFbo: FramebufferTarget | null = null;
  private bloomFboA: FramebufferTarget | null = null;
  private bloomFboB: FramebufferTarget | null = null;

  private useHalfFloat = false;
  private qualityScale = 1.0;

  // Cached uniform locations
  private uScene: Record<string, WebGLUniformLocation | null> = {};
  private uBright: Record<string, WebGLUniformLocation | null> = {};
  private uBlur: Record<string, WebGLUniformLocation | null> = {};
  private uComp: Record<string, WebGLUniformLocation | null> = {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Enables crisp PNG snapshots
    });

    if (!gl) {
      throw new Error('WebGL2 is required for Event Horizon Studio.');
    }
    this.gl = gl;

    // Enable floating-point HDR render targets if supported
    const floatExt = gl.getExtension('EXT_color_buffer_float');
    const halfFloatExt = gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');
    this.useHalfFloat = Boolean(floatExt || halfFloatExt);

    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO');
    this.vao = vao;

    this.sceneProg = this.createProgram(FULLSCREEN_VERT, BLACKHOLE_FRAG);
    this.brightProg = this.createProgram(FULLSCREEN_VERT, BRIGHTPASS_FRAG);
    this.blurProg = this.createProgram(FULLSCREEN_VERT, BLUR_FRAG);
    this.compositeProg = this.createProgram(FULLSCREEN_VERT, COMPOSITE_FRAG);

    this.cacheUniforms();
    this.resize(window.innerWidth, window.innerHeight);
  }

  public setQualityScale(scale: number): void {
    this.qualityScale = Math.max(0.45, Math.min(1.5, scale));
    this.resize(window.innerWidth, window.innerHeight);
  }

  public getQualityScale(): number {
    return this.qualityScale;
  }

  public getRenderResolution(): { width: number; height: number } {
    return {
      width: this.sceneFbo?.width ?? this.canvas.width,
      height: this.sceneFbo?.height ?? this.canvas.height,
    };
  }

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Failed to create shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
      gl.deleteShader(shader);
      throw new Error(`Shader compile failed:\n${log}`);
    }
    return shader;
  }

  private createProgram(vertSrc: string, fragSrc: string): WebGLProgram {
    const gl = this.gl;
    const vert = this.compileShader(gl.VERTEX_SHADER, vertSrc);
    const frag = this.compileShader(gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    if (!prog) throw new Error('Failed to create program');
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'Unknown link error';
      gl.deleteProgram(prog);
      throw new Error(`Program link failed:\n${log}`);
    }
    return prog;
  }

  private cacheUniforms(): void {
    const gl = this.gl;
    const sceneNames = [
      'uResolution', 'uTime', 'uCamPos', 'uCamRight', 'uCamUp', 'uCamForward', 'uFov',
      'uMass', 'uSpin', 'uDiskDensity', 'uDiskTemp', 'uTurbulence', 'uDoppler',
      'uLensing', 'uJetIntensity', 'uNebulaAmount', 'uWaveAge',
      'uColorHot', 'uColorMid', 'uColorCool', 'uColorJet', 'uColorNebulaA', 'uColorNebulaB',
    ];
    for (const name of sceneNames) {
      this.uScene[name] = gl.getUniformLocation(this.sceneProg, name);
    }

    this.uBright.uScene = gl.getUniformLocation(this.brightProg, 'uScene');
    this.uBright.uThreshold = gl.getUniformLocation(this.brightProg, 'uThreshold');

    this.uBlur.uInput = gl.getUniformLocation(this.blurProg, 'uInput');
    this.uBlur.uDirection = gl.getUniformLocation(this.blurProg, 'uDirection');

    for (const name of ['uScene', 'uBloom', 'uBloomStrength', 'uExposure', 'uChromatic', 'uTime']) {
      this.uComp[name] = gl.getUniformLocation(this.compositeProg, name);
    }
  }

  private createTarget(width: number, height: number): FramebufferTarget {
    const gl = this.gl;
    const texture = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!texture || !fbo) throw new Error('Failed to allocate framebuffer');

    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (this.useHalfFloat) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE && this.useHalfFloat) {
      // Fallback to RGBA8 if RGBA16F isn't renderable on this GPU
      this.useHalfFloat = false;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, texture, width, height };
  }

  private destroyTarget(target: FramebufferTarget | null): void {
    if (!target) return;
    this.gl.deleteFramebuffer(target.fbo);
    this.gl.deleteTexture(target.texture);
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const displayW = Math.max(1, Math.floor(cssWidth * dpr));
    const displayH = Math.max(1, Math.floor(cssHeight * dpr));

    this.canvas.width = displayW;
    this.canvas.height = displayH;

    // Scene raymarch resolution scaled by quality factor for smooth 60 FPS
    const sceneW = Math.max(160, Math.floor(displayW * this.qualityScale * 0.85));
    const sceneH = Math.max(90, Math.floor(displayH * this.qualityScale * 0.85));
    const bloomW = Math.max(80, Math.floor(sceneW * 0.5));
    const bloomH = Math.max(45, Math.floor(sceneH * 0.5));

    this.destroyTarget(this.sceneFbo);
    this.destroyTarget(this.bloomFboA);
    this.destroyTarget(this.bloomFboB);

    this.sceneFbo = this.createTarget(sceneW, sceneH);
    this.bloomFboA = this.createTarget(bloomW, bloomH);
    this.bloomFboB = this.createTarget(bloomW, bloomH);
  }

  public render(
    time: number,
    waveAge: number,
    camera: CameraState,
    params: SimulationParams
  ): void {
    if (!this.sceneFbo || !this.bloomFboA || !this.bloomFboB) return;
    const gl = this.gl;

    gl.bindVertexArray(this.vao);

    // 1. Raymarch black hole into HDR scene FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo.fbo);
    gl.viewport(0, 0, this.sceneFbo.width, this.sceneFbo.height);
    gl.useProgram(this.sceneProg);

    gl.uniform2f(this.uScene.uResolution, this.sceneFbo.width, this.sceneFbo.height);
    gl.uniform1f(this.uScene.uTime, time);
    gl.uniform3fv(this.uScene.uCamPos, camera.position);
    gl.uniform3fv(this.uScene.uCamRight, camera.right);
    gl.uniform3fv(this.uScene.uCamUp, camera.up);
    gl.uniform3fv(this.uScene.uCamForward, camera.forward);
    gl.uniform1f(this.uScene.uFov, params.fov);

    gl.uniform1f(this.uScene.uMass, params.mass);
    gl.uniform1f(this.uScene.uSpin, params.spin);
    gl.uniform1f(this.uScene.uDiskDensity, params.diskDensity);
    gl.uniform1f(this.uScene.uDiskTemp, params.diskTemp);
    gl.uniform1f(this.uScene.uTurbulence, params.turbulence);
    gl.uniform1f(this.uScene.uDoppler, params.doppler);
    gl.uniform1f(this.uScene.uLensing, params.lensing);
    gl.uniform1f(this.uScene.uJetIntensity, params.jetIntensity);
    gl.uniform1f(this.uScene.uNebulaAmount, params.nebulaAmount);
    gl.uniform1f(this.uScene.uWaveAge, waveAge);

    gl.uniform3fv(this.uScene.uColorHot, params.colorHot);
    gl.uniform3fv(this.uScene.uColorMid, params.colorMid);
    gl.uniform3fv(this.uScene.uColorCool, params.colorCool);
    gl.uniform3fv(this.uScene.uColorJet, params.colorJet);
    gl.uniform3fv(this.uScene.uColorNebulaA, params.colorNebulaA);
    gl.uniform3fv(this.uScene.uColorNebulaB, params.colorNebulaB);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Bright-pass extraction into bloomFboA
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA.fbo);
    gl.viewport(0, 0, this.bloomFboA.width, this.bloomFboA.height);
    gl.useProgram(this.brightProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.texture);
    gl.uniform1i(this.uBright.uScene, 0);
    gl.uniform1f(this.uBright.uThreshold, 0.85);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Separable Gaussian blur ping-pong (2 iterations for wide lush glow)
    gl.useProgram(this.blurProg);
    gl.uniform1i(this.uBlur.uInput, 0);
    const texelX = 1.0 / this.bloomFboA.width;
    const texelY = 1.0 / this.bloomFboA.height;

    for (let iter = 0; iter < 2; iter++) {
      const spread = iter === 0 ? 1.25 : 2.35;

      // Horizontal: A -> B
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomFboA.texture);
      gl.uniform2f(this.uBlur.uDirection, texelX * spread, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Vertical: B -> A
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomFboB.texture);
      gl.uniform2f(this.uBlur.uDirection, 0.0, texelY * spread);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 4. Composite HDR scene + bloom + anamorphic flare + ACES tone map to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.compositeProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.texture);
    gl.uniform1i(this.uComp.uScene, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomFboA.texture);
    gl.uniform1i(this.uComp.uBloom, 1);

    gl.uniform1f(this.uComp.uBloomStrength, params.bloomStrength);
    gl.uniform1f(this.uComp.uExposure, params.exposure);
    gl.uniform1f(this.uComp.uChromatic, params.chromatic);
    gl.uniform1f(this.uComp.uTime, time);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
