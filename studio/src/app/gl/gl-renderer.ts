/**
 * Procedural WebGL background engine.
 *
 * Each frame is a chain of full-screen GPU passes:
 *   scene field (preset shader) -> bloom bright-pass -> separable blur ->
 *   composite (tonemap, chromatic aberration, grain, rings, vignette).
 *
 * The scene field is a pure function of normalized surface coordinates and the
 * seamless loop phase, so the preview, still export and video export share it.
 */

import {
  BLUR_FRAGMENT,
  BRIGHT_FRAGMENT,
  COMPOSITE_FRAGMENT,
  SCENE_FRAGMENT,
  VERTEX_SHADER,
} from "./gl-shaders";

export type GlPresetUniform = Readonly<{
  mode: number;
  tint: readonly [number, number, number];
}>;

export type GlFrameRequest = Readonly<{
  accents: readonly (readonly [number, number, number])[];
  base: readonly [number, number, number];
  bloom: number;
  distortion: number;
  flow: number;
  grain: number;
  height: number;
  /** Ring / ray intensity. */
  rays: number;
  scale: number;
  softness: number;
  /** Loop phase in [0, 1). */
  phase: number;
  preset: string;
  toggles: Readonly<{ bloom: boolean; grain: boolean; rings: boolean; vignette: boolean }>;
  vignette: number;
  warp: number;
  width: number;
}>;

export type GlPresetMode = 0 | 1 | 2 | 3 | 4 | 5;

type Program = Readonly<{
  attribs: { position: number };
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  uniforms: Readonly<Record<string, WebGLUniformLocation | null>>;
}>;

const PRESET_MODES: Readonly<Record<string, GlPresetMode>> = {
  "aurora-veil": 1,
  "glass-ripple": 4,
  "hyperspace": 5,
  "liquid-chrome": 2,
  "nebula-drift": 3,
  "plasma-silk": 0,
};

export function readPresetMode(presetId: string): GlPresetMode {
  return PRESET_MODES[presetId] ?? 0;
}

export const GL_MAX_ACCENTS = 8;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("WebGL could not allocate a shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "unknown shader error";
    gl.deleteShader(shader);
    throw new Error(`WebGL background shader failed to compile: ${log}`);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  fragmentSource: string,
  uniformNames: readonly string[],
): Program {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) throw new Error("WebGL could not allocate a program.");
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "unknown link error";
    gl.deleteProgram(program);
    throw new Error(`WebGL background program failed to link: ${log}`);
  }

  return {
    attribs: { position: 0 },
    gl,
    program,
    uniforms: Object.fromEntries(
      uniformNames.map((name) => [name, gl.getUniformLocation(program, name)]),
    ),
  };
}

function createTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error("WebGL could not allocate a texture.");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

/** A WebGL2-capable surface: the live canvas or an offscreen export canvas. */
export type GlCanvas = HTMLCanvasElement | OffscreenCanvas;

export type GlResource = Readonly<{
  canvas: GlCanvas;
  dispose: () => void;
  gl: WebGL2RenderingContext;
  sceneTexture: WebGLTexture;
  bloomTexture: WebGLTexture;
  blurTexture: WebGLTexture;
  programs: Readonly<{
    scene: Program;
    bright: Program;
    blur: Program;
    composite: Program;
  }>;
  quad: WebGLBuffer;
  textureSize: { bloom: { height: number; width: number }; scene: { height: number; width: number } };
}>;

const SCENE_UNIFORMS = [
  "uResolution", "uPhase", "uTime", "uRandom", "uPreset", "uAccentCount",
  "uAccent0", "uAccent1", "uAccent2", "uAccent3", "uAccent4", "uAccent5", "uAccent6", "uAccent7",
  "uBase", "uScale", "uFlow", "uDistortion", "uWarp", "uRays", "uSoftness",
] as const;

export function createGlResource(canvas: GlCanvas): GlResource {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    stencil: false,
  });
  if (!gl) throw new Error("This background needs WebGL2, which this browser did not provide.");

  const quad = gl.createBuffer();
  if (!quad) throw new Error("WebGL could not allocate geometry.");
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );

  const scene = createProgram(gl, SCENE_FRAGMENT, SCENE_UNIFORMS);
  const bright = createProgram(gl, BRIGHT_FRAGMENT, ["uSource", "uThreshold"]);
  const blur = createProgram(gl, BLUR_FRAGMENT, ["uSource", "uDirection", "uTexel"]);
  const composite = createProgram(gl, COMPOSITE_FRAGMENT, [
    "uScene", "uBloom", "uResolution", "uBloomStrength", "uGrain", "uGrainEnabled",
    "uVignette", "uVignetteEnabled", "uRings", "uRingsEnabled", "uWarp", "uSoftness", "uPhase",
  ]);

  const sceneTexture = createTexture(gl);
  const bloomTexture = createTexture(gl);
  const blurTexture = createTexture(gl);
  let textureSize = {
    bloom: { height: 1, width: 1 },
    scene: { height: 1, width: 1 },
  };

  return {
    bloomTexture,
    blurTexture,
    canvas,
    dispose: () => {
      gl.deleteBuffer(quad);
      gl.deleteTexture(sceneTexture);
      gl.deleteTexture(bloomTexture);
      gl.deleteTexture(blurTexture);
      gl.deleteProgram(scene.program);
      gl.deleteProgram(bright.program);
      gl.deleteProgram(blur.program);
      gl.deleteProgram(composite.program);
      // The context itself stays alive: a React remount reuses the same canvas,
      // and a lost context cannot be reinitialized on that element.
    },
    gl,
    programs: { blur, bright, composite, scene },
    quad,
    sceneTexture,
    textureSize,
  };
}

function allocate(
  gl: WebGL2RenderingContext,
  texture: WebGLTexture,
  width: number,
  height: number,
): void {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // Immutable storage keeps the texture allocated without an untyped null
  // upload, which the product boundary forbids.
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
}

function drawQuad(program: Program, quad: WebGLBuffer): void {
  const { gl } = program;
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function bindTexture(
  gl: WebGL2RenderingContext,
  texture: WebGLTexture,
  uniform: WebGLUniformLocation | null,
  unit: number,
): void {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (uniform) gl.uniform1i(uniform, unit);
}

function blurBloom(
  gl: WebGL2RenderingContext,
  resource: GlResource,
  bloomWidth: number,
  bloomHeight: number,
): void {
  for (let iteration = 0; iteration < 2; iteration += 1) {
    blitBlur(gl, resource, resource.blurTexture, resource.bloomTexture, [1, 0], bloomWidth, bloomHeight);
    blitBlur(gl, resource, resource.bloomTexture, resource.blurTexture, [0, 1], bloomWidth, bloomHeight);
  }
}

function blitBlur(
  gl: WebGL2RenderingContext,
  resource: GlResource,
  target: WebGLTexture,
  source: WebGLTexture,
  direction: readonly [number, number],
  width: number,
  height: number,
): void {
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
  gl.useProgram(resource.programs.blur.program);
  bindTexture(gl, source, resource.programs.blur.uniforms["uSource"]!, 0);
  gl.uniform2f(resource.programs.blur.uniforms["uDirection"]!, direction[0], direction[1]);
  gl.uniform2f(resource.programs.blur.uniforms["uTexel"]!, 1 / width, 1 / height);
  drawQuad(resource.programs.blur, resource.quad);
}

function compositePass(
  gl: WebGL2RenderingContext,
  resource: GlResource,
  request: GlFrameRequest,
  width: number,
  height: number,
  bloomEnabled: boolean,
): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(resource.programs.composite.program);
  const uniforms = resource.programs.composite.uniforms;
  const bloomSource = bloomEnabled ? resource.bloomTexture : resource.sceneTexture;
  bindTexture(gl, resource.sceneTexture, uniforms["uScene"]!, 0);
  bindTexture(gl, bloomSource, uniforms["uBloom"]!, 1);
  gl.uniform2f(uniforms["uResolution"]!, width, height);
  gl.uniform1f(uniforms["uBloomStrength"]!, bloomEnabled ? request.bloom * 0.55 : 0);
  gl.uniform1f(uniforms["uGrain"]!, request.toggles.grain ? request.grain : 0);
  gl.uniform1f(uniforms["uGrainEnabled"]!, request.toggles.grain ? 1 : 0);
  gl.uniform1f(uniforms["uVignette"]!, request.vignette);
  gl.uniform1f(uniforms["uVignetteEnabled"]!, request.toggles.vignette ? 1 : 0);
  gl.uniform1f(uniforms["uRings"]!, request.toggles.rings ? request.rays : 0);
  gl.uniform1f(uniforms["uRingsEnabled"]!, request.toggles.rings ? 1 : 0);
  gl.uniform1f(uniforms["uWarp"]!, request.warp);
  gl.uniform1f(uniforms["uSoftness"]!, request.softness);
  gl.uniform1f(uniforms["uPhase"]!, request.phase);
  drawQuad(resource.programs.composite, resource.quad);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

export function renderGlFrame(resource: GlResource, request: GlFrameRequest): void {
  const { gl } = resource;
  const width = Math.max(1, Math.round(request.width));
  const height = Math.max(1, Math.round(request.height));

  if (resource.canvas.width !== width || resource.canvas.height !== height) {
    resource.canvas.width = width;
    resource.canvas.height = height;
  }

  const bloomWidth = Math.max(1, Math.floor(width / 2));
  const bloomHeight = Math.max(1, Math.floor(height / 2));
  if (
    resource.textureSize.scene.width !== width ||
    resource.textureSize.scene.height !== height
  ) {
    allocate(gl, resource.sceneTexture, width, height);
    resource.textureSize.scene = { height, width };
  }
  if (
    resource.textureSize.bloom.width !== bloomWidth ||
    resource.textureSize.bloom.height !== bloomHeight
  ) {
    allocate(gl, resource.bloomTexture, bloomWidth, bloomHeight);
    allocate(gl, resource.blurTexture, bloomWidth, bloomHeight);
    resource.textureSize.bloom = { height: bloomHeight, width: bloomWidth };
  }

  // Pass 1: procedural scene field into an offscreen texture.
  const sceneFramebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFramebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    resource.sceneTexture,
    0,
  );
  gl.viewport(0, 0, width, height);
  gl.useProgram(resource.programs.scene.program);
  const sceneUniforms = resource.programs.scene.uniforms;
  gl.uniform2f(sceneUniforms["uResolution"]!, width, height);
  gl.uniform1f(sceneUniforms["uPhase"]!, request.phase);
  gl.uniform1f(sceneUniforms["uTime"]!, request.phase);
  gl.uniform1f(sceneUniforms["uRandom"]!, 0.5);
  drawSceneField(gl, resource, request);

  // Passes 2 and 3: bright-pass bloom, blurred at half resolution.
  const bloomEnabled = request.toggles.bloom && request.bloom > 0.001;
  if (bloomEnabled) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFramebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, resource.bloomTexture, 0,
    );
    gl.viewport(0, 0, bloomWidth, bloomHeight);
    gl.useProgram(resource.programs.bright.program);
    bindTexture(gl, resource.sceneTexture, resource.programs.bright.uniforms["uSource"]!, 0);
    gl.uniform1f(resource.programs.bright.uniforms["uThreshold"]!, 0.42);
    drawQuad(resource.programs.bright, resource.quad);
    blurBloom(gl, resource, bloomWidth, bloomHeight);
  }

  // Pass 4: composite to the visible canvas.
  compositePass(gl, resource, request, width, height, bloomEnabled);
  gl.deleteFramebuffer(sceneFramebuffer);
}

function drawSceneField(
  gl: WebGL2RenderingContext,
  resource: GlResource,
  request: GlFrameRequest,
): void {
  const uniforms = resource.programs.scene.uniforms;
  gl.uniform1i(uniforms["uPreset"]!, readPresetMode(request.preset));
  gl.uniform1i(uniforms["uAccentCount"]!, Math.min(GL_MAX_ACCENTS, Math.max(1, request.accents.length)));
  for (let index = 0; index < GL_MAX_ACCENTS; index += 1) {
    const accent = request.accents[Math.min(index, request.accents.length - 1)] ?? [0, 0, 0];
    gl.uniform3f(uniforms[`uAccent${index}`]!, accent[0], accent[1], accent[2]);
  }
  gl.uniform3f(uniforms["uBase"]!, request.base[0], request.base[1], request.base[2]);
  gl.uniform1f(uniforms["uScale"]!, request.scale);
  gl.uniform1f(uniforms["uFlow"]!, request.flow);
  gl.uniform1f(uniforms["uDistortion"]!, request.distortion);
  gl.uniform1f(uniforms["uWarp"]!, request.warp);
  gl.uniform1f(uniforms["uRays"]!, request.rays);
  gl.uniform1f(uniforms["uSoftness"]!, request.softness);
  drawQuad(resource.programs.scene, resource.quad);
}
