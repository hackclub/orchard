const DEFAULT_PROBE_IMAGE =
  'docker.io/library/debian:12.15-slim@sha256:734a72b3d6142a71993b4bc580ca01d8ca687f77a2c422d96a961d3376b179bc';

export function probeImage(env: NodeJS.ProcessEnv = process.env): string {
  return env.DOCTOR_PROBE_IMAGE || DEFAULT_PROBE_IMAGE;
}
