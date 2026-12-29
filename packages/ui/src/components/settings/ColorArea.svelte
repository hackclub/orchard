<script lang="ts">
  import { clamp } from '../../tokens/color';

  let {
    hue,
    saturation,
    brightness,
    color,
    label,
    disabled = false,
    onpick
  }: {
    hue: number;
    saturation: number;
    brightness: number;
    color: string;
    label: string;
    disabled?: boolean;
    onpick: (saturation: number, brightness: number) => void;
  } = $props();

  let area = $state<HTMLElement>();
  let pressed = $state(false);
  let from = { s: 0, v: 0 };

  const percent = (n: number) => Math.round(n * 100);

  function follow(event: PointerEvent) {
    const box = area!.getBoundingClientRect();
    onpick(
      clamp((event.clientX - box.left) / box.width, 0, 1),
      clamp(1 - (event.clientY - box.top) / box.height, 0, 1)
    );
  }

  function onpointerdown(event: PointerEvent) {
    if (disabled || event.button !== 0) return;
    from = { s: saturation, v: brightness };
    pressed = true;
    area!.setPointerCapture(event.pointerId);
    follow(event);
  }

  function onpointercancel() {
    if (!pressed) return;
    pressed = false;
    onpick(from.s, from.v);
  }

  function onkeydown(event: KeyboardEvent) {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? 0.1 : 0.01;
    const move: Record<string, [number, number]> = {
      ArrowRight: [step, 0],
      ArrowLeft: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
      PageUp: [0, 0.1],
      PageDown: [0, -0.1],
      Home: [-1, 0],
      End: [1, 0]
    };
    const by = move[event.key];
    if (!by) return;
    event.preventDefault();
    onpick(clamp(saturation + by[0], 0, 1), clamp(brightness + by[1], 0, 1));
  }
</script>

<div
  bind:this={area}
  class="area"
  class:area--pressed={pressed}
  style:--hue={hue}
  style:--x={saturation}
  style:--y={1 - brightness}
  style:--color={color}
  role="slider"
  tabindex={disabled ? -1 : 0}
  aria-label={label}
  aria-roledescription="2D slider"
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={percent(saturation)}
  aria-valuetext="Saturation {percent(saturation)}%, brightness {percent(brightness)}%"
  aria-disabled={disabled}
  {onpointerdown}
  onpointermove={(event) => pressed && follow(event)}
  onpointerup={() => (pressed = false)}
  {onpointercancel}
  {onkeydown}
>
  <div class="mover"><span class="thumb"></span></div>
</div>

<style>
  .area {
    --knob: 1.75rem;
    position: relative;
    container-type: size;
    width: 100%;
    height: 9rem;
    border-radius: calc(var(--area-r, var(--radius-panel)) * var(--corner-scale));
    corner-shape: var(--corner);
    background:
      linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent),
      hsl(var(--hue) 100% 50%);
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--neutral-10) 14%, transparent);
    cursor: crosshair;
    touch-action: none;
    user-select: none;
  }
  .area[aria-disabled='true'] {
    cursor: not-allowed;
    opacity: 0.45;
  }
  .area:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .mover {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
    transform: translate(
      clamp(0px, calc(var(--x) * 100cqw - var(--knob) / 2), calc(100cqw - var(--knob))),
      clamp(0px, calc(var(--y) * 100cqh - var(--knob) / 2), calc(100cqh - var(--knob)))
    );
  }
  .thumb {
    display: block;
    width: var(--knob);
    height: var(--knob);
    border: 3px solid white;
    border-radius: 50%;
    background: var(--color) padding-box;
    box-shadow:
      0 0 0 0.5px color-mix(in oklab, black 20%, transparent),
      0 2px 6px color-mix(in oklab, black 28%, transparent);
    transition: transform var(--spring-lift-duration) var(--spring-lift);
  }
  .area--pressed .thumb {
    transform: scale(calc(1 + 0.12 * var(--motion-move)));
  }
  @media (pointer: coarse) {
    .area {
      height: 13rem;
    }
  }
</style>
