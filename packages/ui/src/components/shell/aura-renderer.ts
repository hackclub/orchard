import { ambientHeld } from './motion';
import { soften } from './soften';
import { BLUR, BLUR_SIZE, COMPOSITE, FIELD_SIZE, PRESENT, VERTEX } from './aura-shaders';

const PICTURE_SIZE = 256;
const FRAME_MS = 1000 / 30 - 2;
const MAX_STEP_MS = 100;
const SATURATION = 1.27;
const BLUR_STEP = 0.013;
const DENSITY = 0.5;
const MAX_EDGE = 1024;
const ASPECT = 1.6;
const STILL_SCALES = [1.7, 1, 0.6, 0.32];
const STILL_ORBITS = [0, 0, 0.16, 0.22];
const STILL_BLUR = 0.07;

type Scene = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  picture: CanvasRenderingContext2D;
  previous: CanvasRenderingContext2D | null;
  texture: WebGLTexture | null;
  image: CanvasImageSource | null;
  filled: boolean;
  stale: boolean;
  playing: boolean;
  frame: number;
  faded: number;
  fadeMs: number;
};

export type AuraScene = {
  show: (image: CanvasImageSource, fadeMs: number) => void;
  resize: (width: number, height: number) => void;
  play: (on: boolean) => void;
  destroy: () => void;
};

function context(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas.getContext('2d');
}

function createPainter() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power'
  });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };

  const link = (fragment: string) => {
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  };

  const texture = () => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };

  const target = (size: number, mips: boolean) => {
    const made = texture();
    if (!mips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const levels = mips ? Math.log2(size) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGB10_A2, size, size);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
    return { texture: made, buffer };
  };

  const setup = () => {
    const composite = link(COMPOSITE);
    const blur = link(BLUR);
    const present = link(PRESENT);
    if (!composite || !blur || !present) return null;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    return {
      composite,
      blur,
      present,
      field: target(FIELD_SIZE, true),
      across: target(BLUR_SIZE, false),
      down: target(BLUR_SIZE, false),
      frame: gl.getUniformLocation(composite, 'u_frame'),
      step: gl.getUniformLocation(blur, 'u_step'),
      lod: gl.getUniformLocation(blur, 'u_lod'),
      size: gl.getUniformLocation(present, 'u_res'),
      saturation: gl.getUniformLocation(present, 'u_saturation')
    };
  };

  let kit = setup();
  if (!kit) return null;
  const fieldLod = 2.5 - Math.log2(256 / FIELD_SIZE);

  return {
    canvas,
    lost: () => gl.isContextLost() || !kit,
    restore() {
      kit = setup();
    },
    upload(scene: Scene) {
      if (!scene.texture) scene.texture = texture();
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene.picture.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    release(scene: Scene) {
      gl.deleteTexture(scene.texture);
      scene.texture = null;
    },
    idle() {
      canvas.width = 1;
      canvas.height = 1;
    },
    draw(scene: Scene) {
      if (!kit) return;
      const { width, height } = scene.canvas;
      if (canvas.width < width) canvas.width = width;
      if (canvas.height < height) canvas.height = height;

      gl.bindFramebuffer(gl.FRAMEBUFFER, kit.field.buffer);
      gl.viewport(0, 0, FIELD_SIZE, FIELD_SIZE);
      gl.useProgram(kit.composite);
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      gl.uniform1f(kit.frame, scene.frame);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.viewport(0, 0, BLUR_SIZE, BLUR_SIZE);
      gl.useProgram(kit.blur);
      gl.bindFramebuffer(gl.FRAMEBUFFER, kit.across.buffer);
      gl.bindTexture(gl.TEXTURE_2D, kit.field.texture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform2f(kit.step, BLUR_STEP, 0);
      gl.uniform1f(kit.lod, fieldLod);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, kit.down.buffer);
      gl.bindTexture(gl.TEXTURE_2D, kit.across.texture);
      gl.uniform2f(kit.step, 0, BLUR_STEP);
      gl.uniform1f(kit.lod, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(kit.present);
      gl.bindTexture(gl.TEXTURE_2D, kit.down.texture);
      gl.uniform2f(kit.size, width, height);
      gl.uniform1f(kit.saturation, SATURATION);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      scene.ctx.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
    }
  };
}

const scenes: Scene[] = [];
let painter: ReturnType<typeof createPainter> | undefined;
let still: CanvasRenderingContext2D | null | undefined;
let raf = 0;
let last = 0;

function paintStill(scene: Scene) {
  still ??= context(FIELD_SIZE);
  if (!still) return;
  const size = FIELD_SIZE;
  still.setTransform(1, 0, 0, 1, 0, 0);
  still.fillRect(0, 0, size, size);
  for (let i = 0; i < STILL_SCALES.length; i++) {
    const phase = (i * Math.PI) / 2;
    const side = STILL_SCALES[i] * size;
    still.setTransform(1, 0, 0, 1, 0, 0);
    still.translate(
      size * (0.5 + STILL_ORBITS[i] * Math.cos(phase)),
      size * (0.5 + STILL_ORBITS[i] * Math.sin(phase))
    );
    still.rotate(phase);
    still.drawImage(scene.picture.canvas, -side / 2, -side / 2, side, side);
  }
  const pixels = still.getImageData(0, 0, size, size);
  soften(pixels.data, size, STILL_BLUR * size, SATURATION);
  still.putImageData(pixels, 0, 0);
  const { width, height } = scene.canvas;
  const aspect = width / height;
  const wide = aspect > ASPECT;
  const cropWidth = wide ? size : (size * aspect) / ASPECT;
  const cropHeight = wide ? (size * ASPECT) / aspect : size;
  scene.ctx.imageSmoothingQuality = 'high';
  scene.ctx.drawImage(
    still.canvas,
    (size - cropWidth) / 2,
    wide ? Math.min(size * 0.04, size - cropHeight) : 0,
    cropWidth,
    cropHeight,
    0,
    0,
    width,
    height
  );
}

function blend(scene: Scene) {
  const ctx = scene.picture;
  if (!scene.image) return;
  ctx.clearRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
  if (scene.previous && scene.faded < 1) {
    ctx.drawImage(scene.previous.canvas, 0, 0);
    ctx.globalAlpha = scene.faded;
  }
  ctx.drawImage(scene.image, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
  ctx.globalAlpha = 1;
  scene.stale = true;
  if (scene.faded < 1) return;
  scene.image = null;
  scene.previous = null;
}

function paint(scene: Scene) {
  if (!scene.filled) return;
  if (!painter || painter.lost()) {
    paintStill(scene);
    return;
  }
  if (scene.stale) {
    painter.upload(scene);
    scene.stale = false;
  }
  painter.draw(scene);
}

function advance(scene: Scene, elapsed: number) {
  if (scene.image) {
    scene.faded = Math.min(1, scene.faded + elapsed / scene.fadeMs);
    blend(scene);
  }
  if (scene.playing) scene.frame += (elapsed / 1000) * 60;
  paint(scene);
}

const moves = (scene: Scene) =>
  scene.filled && (!!scene.image || (scene.playing && !!painter && !painter.lost()));

function schedule() {
  if (raf || document.hidden) return;
  if (scenes.some(moves)) raf = requestAnimationFrame(tick);
  else last = 0;
}

function tick(now: number) {
  raf = 0;
  const elapsed = last ? Math.min(now - last, MAX_STEP_MS) : 0;
  if (!ambientHeld() && (!last || elapsed >= FRAME_MS)) {
    last = now;
    for (let i = 0; i < scenes.length; i++) {
      if (moves(scenes[i])) advance(scenes[i], elapsed);
    }
  }
  schedule();
}

function onVisibility() {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  } else schedule();
}

function open() {
  if (painter === undefined) {
    painter = createPainter();
    painter?.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      for (const scene of scenes) scene.texture = null;
    });
    painter?.canvas.addEventListener('webglcontextrestored', () => {
      painter?.restore();
      for (const scene of scenes) {
        scene.stale = true;
        paint(scene);
      }
      schedule();
    });
  }
  if (!scenes.length) document.addEventListener('visibilitychange', onVisibility);
}

export function createAura(canvas: HTMLCanvasElement, frame = 0): AuraScene | null {
  const ctx = canvas.getContext('2d', { alpha: false });
  const picture = context(PICTURE_SIZE);
  if (!ctx || !picture) return null;
  open();
  const scene: Scene = {
    canvas,
    ctx,
    picture,
    previous: null,
    image: null,
    texture: null,
    filled: false,
    stale: false,
    playing: false,
    frame,
    faded: 1,
    fadeMs: 1
  };
  scenes.push(scene);

  return {
    show(image, fadeMs) {
      if (scene.filled && fadeMs > 0) {
        const kept = context(PICTURE_SIZE);
        kept?.drawImage(scene.picture.canvas, 0, 0);
        scene.previous = kept;
        scene.faded = 0;
        scene.fadeMs = fadeMs;
      } else {
        scene.previous = null;
        scene.faded = 1;
      }
      scene.image = image;
      scene.filled = true;
      blend(scene);
      paint(scene);
      schedule();
    },
    resize(width, height) {
      const scale = Math.min(DENSITY, MAX_EDGE / Math.max(width, height, 1));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      paint(scene);
    },
    play(on) {
      scene.playing = on;
      schedule();
    },
    destroy() {
      scenes.splice(scenes.indexOf(scene), 1);
      painter?.release(scene);
      if (scenes.length) return;
      painter?.idle();
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  };
}
