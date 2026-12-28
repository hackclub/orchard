export function soften(data: Uint8ClampedArray, size: number, sigma: number, saturation: number) {
  const reach = Math.ceil(sigma * 2.5);
  const weights = new Float32Array(reach * 2 + 1);
  let total = 0;
  for (let i = -reach; i <= reach; i++) {
    weights[i + reach] = Math.exp(-(i * i) / (2 * sigma * sigma));
    total += weights[i + reach];
  }
  const last = size - 1;
  const across = new Float32Array(data.length);
  const pass = (from: ArrayLike<number>, to: Float32Array, step: number, line: number) => {
    for (let row = 0; row < size; row++) {
      for (let at = 0; at < size; at++) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let i = -reach; i <= reach; i++) {
          const near = Math.min(last, Math.max(0, at + i));
          const pixel = (row * line + near * step) * 4;
          const weight = weights[i + reach];
          r += from[pixel] * weight;
          g += from[pixel + 1] * weight;
          b += from[pixel + 2] * weight;
        }
        const pixel = (row * line + at * step) * 4;
        to[pixel] = r / total;
        to[pixel + 1] = g / total;
        to[pixel + 2] = b / total;
      }
    }
  };
  const down = new Float32Array(data.length);
  pass(data, across, 1, size);
  pass(across, down, size, 1);
  for (let i = 0; i < data.length; i += 4) {
    const light = down[i] * 0.2126 + down[i + 1] * 0.7152 + down[i + 2] * 0.0722;
    for (let c = 0; c < 3; c++) data[i + c] = light + (down[i + c] - light) * saturation;
    data[i + 3] = 255;
  }
}
