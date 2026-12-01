export type QualityName = 'low' | 'medium' | 'high' | 'ultra';

/** What each graphics setting turns on (docs/RENDERING.md section 7). */
export interface Quality {
  name: QualityName;
  /** How many lights may cast shadows, and how finely they are traced. */
  shadowLights: number;
  shadowSteps: number;
  bloomLevels: number;
  distortion: boolean;
  /** GPU fluid field for dust and smoke; below this, plain particles. */
  dustField: boolean;
  /** Stateless GPU particle budget. */
  particles: number;
  /** Point lights drawn per frame, at most (the first ones in the list win: the lantern, the cage, the steady lights). */
  maxLights: number;
}

export const QUALITY: Record<QualityName, Quality> = {
  low: { name: 'low', shadowLights: 0, shadowSteps: 0, bloomLevels: 2, distortion: false, dustField: false, particles: 5000, maxLights: 48 },
  medium: { name: 'medium', shadowLights: 4, shadowSteps: 16, bloomLevels: 3, distortion: true, dustField: false, particles: 15000, maxLights: 64 },
  high: { name: 'high', shadowLights: 8, shadowSteps: 24, bloomLevels: 4, distortion: true, dustField: true, particles: 40000, maxLights: 96 },
  ultra: { name: 'ultra', shadowLights: 12, shadowSteps: 32, bloomLevels: 5, distortion: true, dustField: true, particles: 80000, maxLights: 128 },
};

export const QUALITY_ORDER: readonly QualityName[] = ['low', 'medium', 'high', 'ultra'];
