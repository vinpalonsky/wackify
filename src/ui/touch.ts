import { Spring } from './spring.ts';

/** How far the drawing moves away and how wide the push is, in pixels on screen. */
const MOUSE = { push: 30, reach: 60 };
/** A finger hides more of the drawing than a mouse pointer. */
const FINGER = { push: 34, reach: 56 };

const CORNERS = `
attribute vec2 corner;
varying vec2 place;
void main() {
  place = corner;
  gl_Position = vec4(corner.x * 2. - 1., 1. - corner.y * 2., 0, 1);
}`;

/**
 * Every point moves straight away from the pointer, less and less with the distance.
 * For each pixel this looks for the point that was moved there. It cannot be calculated
 * directly, so it guesses and improves the guess. Next to the pointer only paper is left.
 * An image behind the lines stays in place: only what looks different from it is moved.
 */
const PUSH = `
precision highp float;
varying vec2 place;
uniform sampler2D artwork, backdrop;
uniform bool hasBackdrop;
uniform vec2 size, pointer;
uniform vec3 paper;
uniform float push, reach;
void main() {
  vec2 away = place * size - pointer;
  float now = length(away), before = now;
  for (int i = 0; i < 14; i++) before = now - push * exp(-before * before / (reach * reach));
  vec2 from = now > 0. ? pointer + away / now * before : pointer;
  float edge = max(push, 0.) * .3;
  float shown = edge > 0. ? smoothstep(0., edge, before) : 1.;
  vec3 moved = texture2D(artwork, from / size).rgb;
  vec3 under = paper;
  if (hasBackdrop) {
    under = texture2D(backdrop, place).rgb;
    shown *= smoothstep(.04, .16, distance(moved, texture2D(backdrop, from / size).rgb));
  }
  gl_FragColor = vec4(mix(under, moved, shown), 1);
}`;

interface Options {
  artwork: HTMLCanvasElement;
  /** A canvas exactly on top of the artwork. The artwork itself never changes. */
  layer: HTMLCanvasElement;
  paper: () => string;
  /** The image behind the lines, if there is one. */
  backdrop: () => ImageBitmap | undefined;
  /** Whether the artwork changes all the time. */
  isMoving: () => boolean;
}

/** Makes the drawing move away from the mouse or finger, and spring back afterwards. */
export class Touch {
  private readonly options: Options;
  private readonly gl: WebGLRenderingContext | null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private readonly strength = new Spring(170, 14);
  private readonly x = new Spring(500, 38);
  private readonly y = new Spring(500, 38);
  private pointer: { x: number; y: number } | null = null;
  private last = { x: 0, y: 0 };
  private shape = MOUSE;
  private request = 0;
  private before = 0;
  private isOn = false;
  private loadedBackdrop: ImageBitmap | undefined;

  constructor(options: Options) {
    this.options = options;
    const { artwork, layer } = options;
    // Without a graphics card this would be too slow to follow the pointer.
    this.gl = layer.getContext('webgl', { alpha: false, failIfMajorPerformanceCaveat: true });
    if (!this.gl) return;
    this.prepare(this.gl);

    // Phones can take the graphics card away from a page in the background.
    layer.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.rest();
    });
    layer.addEventListener('webglcontextrestored', () => this.prepare(this.gl!));

    const follow = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      const box = artwork.getBoundingClientRect();
      this.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      this.shape = event.pointerType === 'touch' ? FINGER : MOUSE;
      this.wake();
    };
    artwork.addEventListener('pointerdown', follow);
    artwork.addEventListener('pointermove', follow);
    artwork.addEventListener('pointerleave', (event) => {
      if (event.isPrimary) this.pointer = null;
      this.wake();
    });
  }

  get works() {
    return this.gl !== null;
  }

  set on(on: boolean) {
    this.isOn = on && this.works;
    // One finger pushes the lines, so it cannot scroll. Two can still zoom.
    this.options.artwork.style.touchAction = this.isOn ? 'pinch-zoom' : '';
    this.wake();
  }

  /** Call it when the artwork changes. It draws until nothing moves any more. */
  wake() {
    if (!this.works || this.request) return;
    this.before = performance.now();
    this.request = requestAnimationFrame(this.step);
  }

  private readonly step = (now: number) => {
    this.request = 0;
    const pointer = this.isOn ? this.pointer : null;
    const target = pointer ? 1 : 0;
    // A new push starts under the pointer instead of flying there.
    if (pointer && this.strength.isResting(0)) {
      this.x.jump(pointer.x);
      this.y.jump(pointer.y);
    }
    if (pointer) this.last = pointer;

    const seconds = (now - this.before) / 1000;
    this.before = now;
    this.strength.step(target, seconds);
    this.x.step(this.last.x, seconds);
    this.y.step(this.last.y, seconds);

    const resting =
      this.strength.isResting(target) && this.x.isResting(this.last.x) && this.y.isResting(this.last.y);
    if (resting && !pointer) return this.rest();
    this.draw();
    if (!resting || this.options.isMoving()) this.request = requestAnimationFrame(this.step);
  };

  private rest() {
    cancelAnimationFrame(this.request);
    this.request = 0;
    this.strength.jump(0);
    this.options.layer.hidden = true;
  }

  private draw() {
    const { artwork, layer, paper, backdrop } = this.options;
    const gl = this.gl!;
    if (gl.isContextLost()) return;
    if (layer.width !== artwork.width) layer.width = artwork.width;
    if (layer.height !== artwork.height) layer.height = artwork.height;
    gl.viewport(0, 0, layer.width, layer.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, artwork);
    const image = backdrop();
    if (image && image !== this.loadedBackdrop) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.activeTexture(gl.TEXTURE0);
      this.loadedBackdrop = image;
    }
    gl.uniform1i(this.uniforms.hasBackdrop, image ? 1 : 0);

    const { size, pointer, push, reach } = this.uniforms;
    const color = Number.parseInt(paper().slice(1), 16);
    gl.uniform2f(size, artwork.clientWidth, artwork.clientHeight);
    gl.uniform2f(pointer, this.x.value, this.y.value);
    gl.uniform3f(
      this.uniforms.paper,
      (color >> 16) / 255,
      ((color >> 8) & 255) / 255,
      (color & 255) / 255,
    );
    gl.uniform1f(push, this.shape.push * this.strength.value);
    gl.uniform1f(reach, this.shape.reach);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    layer.hidden = false;
  }

  private prepare(gl: WebGLRenderingContext) {
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, CORNERS],
      [gl.FRAGMENT_SHADER, PUSH],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    for (const name of ['size', 'pointer', 'paper', 'push', 'reach', 'backdrop', 'hasBackdrop'])
      this.uniforms[name] = gl.getUniformLocation(program, name);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    // The artwork is the first texture, and stays the active one.
    for (const unit of [gl.TEXTURE1, gl.TEXTURE0]) {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.uniform1i(this.uniforms.backdrop, 1);
    this.loadedBackdrop = undefined;
  }
}
