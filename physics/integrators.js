/** 적분기. 상태 s = Float64Array[x, y, vx, vy]  (AU, AU/day). 제자리 갱신 후 s 반환. */

/** Velocity Verlet (심플렉틱). dt [day], gm [AU^3/day^2] */
export function verletStep(s, dt, gm) {
  let x = s[0], y = s[1], r2 = x * x + y * y, f = -gm / (r2 * Math.sqrt(r2));
  const vx = s[2] + 0.5 * dt * f * x, vy = s[3] + 0.5 * dt * f * y;
  x += dt * vx; y += dt * vy;
  r2 = x * x + y * y; f = -gm / (r2 * Math.sqrt(r2));
  s[0] = x; s[1] = y; s[2] = vx + 0.5 * dt * f * x; s[3] = vy + 0.5 * dt * f * y;
  return s;
}

function deriv(x, y, vx, vy, gm, out, o) {
  const r2 = x * x + y * y, f = -gm / (r2 * Math.sqrt(r2));
  out[o] = vx; out[o + 1] = vy; out[o + 2] = f * x; out[o + 3] = f * y;
}
const K = new Float64Array(16);
/** 고전 4차 Runge-Kutta (비교용) */
export function rk4Step(s, dt, gm) {
  const x = s[0], y = s[1], vx = s[2], vy = s[3], h = dt / 2;
  deriv(x, y, vx, vy, gm, K, 0);
  deriv(x + h * K[0], y + h * K[1], vx + h * K[2], vy + h * K[3], gm, K, 4);
  deriv(x + h * K[4], y + h * K[5], vx + h * K[6], vy + h * K[7], gm, K, 8);
  deriv(x + dt * K[8], y + dt * K[9], vx + dt * K[10], vy + dt * K[11], gm, K, 12);
  for (let i = 0; i < 4; i++) s[i] += (dt / 6) * (K[i] + 2 * K[4 + i] + 2 * K[8 + i] + K[12 + i]);
  return s;
}

/** 단위 질량당 역학적 에너지 E = v²/2 − GM/r [AU²/day²] */
export const energy = (s, gm) => 0.5 * (s[2] * s[2] + s[3] * s[3]) - gm / Math.hypot(s[0], s[1]);
/** 단위 질량당 각운동량 L = |r × v| [AU²/day] */
export const angularMomentum = (s) => Math.abs(s[0] * s[3] - s[1] * s[2]);
