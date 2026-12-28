export const FIELD_SIZE = 128;
export const BLUR_SIZE = 128;

export const VERTEX = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

export const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D u_image;
uniform float u_frame;
out vec4 color;

const float SIZE = ${FIELD_SIZE.toFixed(1)};
const float SCALES[4] = float[4](1.7, 1.0, 0.6, 0.32);
const float SPINS[4] = float[4](0.0011, -0.0014, 0.0018, -0.0023);
const float ORBITS[4] = float[4](0.0, 0.0, 0.16, 0.22);
const float ORBIT_SPEEDS[4] = float[4](0.0, 0.0, 0.011, -0.009);
const float TWIST_RADIUS = 0.62;
const float TWIST_ANGLE = 3.2;

vec3 composite(vec2 p) {
	vec3 c = vec3(0.0);
	for (int i = 0; i < 4; i++) {
		float phase = float(i) / 4.0 * 6.2831853;
		float rot = phase + SPINS[i] * u_frame;
		float orbitAngle = u_frame * ORBIT_SPEEDS[i] + phase;
		vec2 center = vec2(0.5) + ORBITS[i] * vec2(cos(orbitAngle), sin(orbitAngle));
		vec2 d = p - center;
		float cs = cos(-rot);
		float sn = sin(-rot);
		vec2 local = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs) / SCALES[i] + 0.5;
		if (local.x >= 0.0 && local.x <= 1.0 && local.y >= 0.0 && local.y <= 1.0) {
			c = textureLod(u_image, local, 1.5).rgb;
		}
	}
	return c;
}

vec2 twist(vec2 p) {
	vec2 d = p - 0.5;
	float dist = length(d);
	if (dist >= TWIST_RADIUS) return p;
	float percent = (TWIST_RADIUS - dist) / TWIST_RADIUS;
	float theta = percent * percent * TWIST_ANGLE;
	float s = sin(theta);
	float c = cos(theta);
	return vec2(d.x * c - d.y * s, d.x * s + d.y * c) + 0.5;
}

void main() {
	vec2 uv = gl_FragCoord.xy / SIZE;
	uv.y = 1.0 - uv.y;
	color = vec4(composite(twist(uv)), 1.0);
}`;

export const BLUR = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform vec2 u_step;
uniform float u_lod;
out vec4 color;

const float SIZE = ${BLUR_SIZE.toFixed(1)};

void main() {
	vec2 uv = gl_FragCoord.xy / SIZE;
	vec3 sum = vec3(0.0);
	float weight = 0.0;
	for (int i = -6; i <= 6; i++) {
		float w = exp(-float(i * i) / 32.0);
		sum += textureLod(u_source, uv + float(i) * u_step, u_lod).rgb * w;
		weight += w;
	}
	color = vec4(sum / weight, 1.0);
}`;

export const PRESENT = `#version 300 es
precision highp float;
uniform sampler2D u_field;
uniform vec2 u_res;
uniform float u_saturation;
out vec4 color;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
	vec2 uv = gl_FragCoord.xy / u_res;
	float aspect = u_res.x / u_res.y;
	float fit = 1.6;
	if (aspect > fit) {
		float range = fit / aspect;
		uv.y = 1.0 - (0.04 + (1.0 - uv.y) * range);
	} else {
		uv.x = 0.5 + (uv.x - 0.5) * aspect / fit;
	}
	vec3 c = texture(u_field, uv).rgb;
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	c = mix(vec3(l), c, u_saturation);
	c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
	color = vec4(c, 1.0);
}`;
