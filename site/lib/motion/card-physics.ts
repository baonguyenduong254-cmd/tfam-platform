const clamp = (n: number, min = -1, max = 1) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));

export type CardPhysicsPose = {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
  shadowX: number;
  shadowY: number;
  edgeAngle: number;
};

/**
 * Computes bounded 3D spring tilt, specular spotlight coordinates,
 * inverse directional depth shadow offset, and rim-light angle.
 */
export function computeCardPhysics(
  x: number,
  y: number,
  width: number,
  height: number,
  maxTilt = 6,
): CardPhysicsPose {
  const safeTilt = Number.isFinite(maxTilt) && maxTilt > 0 ? maxTilt : 0;
  const nx = clamp(width > 0 && Number.isFinite(x) ? (x / width) * 2 - 1 : 0);
  const ny = clamp(height > 0 && Number.isFinite(y) ? (y / height) * 2 - 1 : 0);
  const rotateX = -ny * safeTilt + 0;
  const rotateY = nx * safeTilt + 0;
  const glareX = (nx + 1) * 50;
  const glareY = (ny + 1) * 50;
  const shadowX = Number((-nx * 14).toFixed(2));
  const shadowY = Number((-ny * 14 + 12).toFixed(2));
  const edgeAngle = Math.round((Math.atan2(ny, nx) * 180) / Math.PI + 90);
  return {rotateX, rotateY, glareX, glareY, shadowX, shadowY, edgeAngle};
}
