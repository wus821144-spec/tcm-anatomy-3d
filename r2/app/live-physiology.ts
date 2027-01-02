import * as T from 'three';
import type { RegionalAnchors } from './anatomy-anchor';

/**
 * Pure physiological waveforms for Living 3D Human Body animations (100% offline, deterministic).
 */

/**
 * Returns realistic cardiac contraction factor in [-0.35, +1.0] for a given time (seconds) and BPM.
 * Models P-wave atrial kick + sharp QRS ventricular systole + smooth diastolic relaxation.
 */
export function computeCardiacPulse(timeSec: number, bpm = 72): number {
  const safeBpm = Math.max(40, Math.min(180, bpm));
  const phase = (timeSec * (safeBpm / 60)) % 1;
  // Atrial kick (0.04..0.14)
  const atrial = Math.exp(-Math.pow((phase - 0.10) / 0.035, 2)) * 0.28;
  // Sharp ventricular systole contraction peak (0.18..0.34)
  const systole = Math.exp(-Math.pow((phase - 0.24) / 0.055, 2)) * 1.0;
  // Dicrotic rebound & diastolic fill (-0.28..0)
  const diastole = -Math.exp(-Math.pow((phase - 0.56) / 0.18, 2)) * 0.26;
  return atrial + systole + diastole;
}

/**
 * Returns realistic respiratory lung expansion factor in [0, 1] for a given time (seconds) and breaths/min.
 * Inspiration takes ~40% of cycle, passive expiration ~60%.
 */
export function computeBreathPhase(timeSec: number, breathsPerMin = 14): number {
  const safeRate = Math.max(6, Math.min(40, breathsPerMin));
  const phase = (timeSec * (safeRate / 60)) % 1;
  if (phase < 0.4) {
    const u = phase / 0.4;
    return 0.5 - 0.5 * Math.cos(u * Math.PI);
  }
  const u = (phase - 0.4) / 0.6;
  return 0.5 + 0.5 * Math.cos(u * Math.PI);
}

export interface BloodFlowParticle {
  curve: T.CatmullRomCurve3;
  bead: T.Mesh;
  offset: number;
  speed: number;
  kind: 'arterial' | 'venous' | 'pulmonary';
}

export interface HemodynamicBuildResult {
  group: T.Group;
  particles: BloodFlowParticle[];
}

/**
 * Builds a 3D animated systemic + pulmonary hemodynamic blood-flow overlay anchored to
 * the active Male or Female skeleton (heart -> aorta -> carotids/arms/legs -> IVC/SVC -> lungs).
 */
export function buildHemodynamicFlowGroup(
  anchors: RegionalAnchors,
  clippingPlanes: T.Plane[] = []
): HemodynamicBuildResult {
  const group = new T.Group();
  group.name = 'r2_living_hemodynamics';
  const particles: BloodFlowParticle[] = [];

  const hc = anchors.head.getCenter(new T.Vector3());
  const tc = anchors.torso.getCenter(new T.Vector3());
  const ts = anchors.torso.getSize(new T.Vector3());
  const thMinY = anchors.thorax.min.y;
  const thMaxY = anchors.thorax.max.y;
  const thSpan = Math.max(0.18, thMaxY - thMinY);
  const pMinY = anchors.pelvis.min.y;
  const midZ = (anchors.spineZ + anchors.sternumZ) * 0.5;
  const depthZ = Math.max(0.12, anchors.sternumZ - anchors.spineZ);

  const boxCenter = (b: T.Box3 | undefined, fb: T.Vector3) =>
    b && !b.isEmpty() ? b.getCenter(new T.Vector3()) : fb;

  const heart = boxCenter(
    anchors.heartBox,
    new T.Vector3(tc.x + ts.x * 0.06, thMinY + thSpan * 0.48, midZ + depthZ * 0.16)
  );
  const aorticArch = boxCenter(
    anchors.aorticArchBox,
    new T.Vector3(tc.x + ts.x * 0.03, thMinY + thSpan * 0.72, midZ)
  );
  const abdAorta = boxCenter(
    anchors.abdAortaBox,
    new T.Vector3(tc.x + ts.x * 0.015, pMinY + (thMinY - pMinY) * 0.65, anchors.spineZ + depthZ * 0.24)
  );
  const iliacFork = !anchors.abdAortaBox.isEmpty()
    ? new T.Vector3(abdAorta.x, anchors.abdAortaBox.min.y, abdAorta.z)
    : new T.Vector3(tc.x, pMinY + 0.16, midZ + depthZ * 0.04);
  const lungL = boxCenter(
    anchors.lungLBox,
    new T.Vector3(tc.x + ts.x * 0.21, thMinY + thSpan * 0.58, midZ)
  );
  const lungR = boxCenter(
    anchors.lungRBox,
    new T.Vector3(tc.x - ts.x * 0.21, thMinY + thSpan * 0.58, midZ)
  );
  const svcTop = !anchors.svcBox.isEmpty()
    ? new T.Vector3(
        (anchors.svcBox.min.x + anchors.svcBox.max.x) * 0.5,
        anchors.svcBox.max.y,
        (anchors.svcBox.min.z + anchors.svcBox.max.z) * 0.5
      )
    : new T.Vector3(tc.x - ts.x * 0.06, thMaxY - 0.05, midZ + depthZ * 0.08);
  const rightAtrium = !anchors.heartBox.isEmpty()
    ? new T.Vector3(
        anchors.heartBox.min.x + (anchors.heartBox.max.x - anchors.heartBox.min.x) * 0.22,
        heart.y + 0.008,
        heart.z + 0.004
      )
    : new T.Vector3(tc.x - ts.x * 0.05, thMinY + thSpan * 0.50, midZ + depthZ * 0.14);
  const ivcMid = new T.Vector3(abdAorta.x - 0.022, abdAorta.y, abdAorta.z + 0.01);
  const neckCarotidY = Math.min(hc.y - 0.10, thMaxY + 0.045);

  const addFlowTrack = (
    pts: T.Vector3[],
    kind: 'arterial' | 'venous' | 'pulmonary',
    beadCount: number,
    speed: number
  ) => {
    const curve = new T.CatmullRomCurve3(pts);
    const tubeColor = kind === 'arterial' ? 0xef4444 : kind === 'venous' ? 0x3b82f6 : 0xa855f7;
    const beadColor = kind === 'arterial' ? 0xfca5a5 : kind === 'venous' ? 0x93c5fd : 0xe9d5ff;

    const tube = new T.Mesh(
      new T.TubeGeometry(curve, Math.max(18, pts.length * 8), kind === 'pulmonary' ? 0.0022 : 0.0026, 8, false),
      new T.MeshBasicMaterial({
        color: tubeColor,
        transparent: true,
        opacity: 0.42,
        depthTest: false,
        clippingPlanes,
      })
    );
    tube.renderOrder = 38;
    group.add(tube);

    const beadGeo = new T.SphereGeometry(0.0052, 10, 10);
    for (let i = 0; i < beadCount; i++) {
      const offset = i / beadCount;
      const bead = new T.Mesh(
        beadGeo,
        new T.MeshBasicMaterial({ color: beadColor, transparent: true, opacity: 0.94, depthTest: false })
      );
      curve.getPointAt(offset, bead.position);
      bead.renderOrder = 42;
      group.add(bead);
      particles.push({ curve, bead, offset, speed, kind });
    }
  };

  // Systemic Arterial Outflow (Crimson)
  addFlowTrack(
    [heart, aorticArch, new T.Vector3(hc.x + 0.026, neckCarotidY, midZ + 0.005), new T.Vector3(hc.x + 0.02, hc.y + 0.015, hc.z)],
    'arterial',
    3,
    0.42
  );
  addFlowTrack(
    [heart, aorticArch, new T.Vector3(hc.x - 0.026, neckCarotidY, midZ + 0.005), new T.Vector3(hc.x - 0.02, hc.y + 0.015, hc.z)],
    'arterial',
    3,
    0.42
  );
  addFlowTrack([heart, aorticArch, anchors.shoulderL.clone(), anchors.wristL.clone()], 'arterial', 4, 0.36);
  addFlowTrack([heart, aorticArch, anchors.shoulderR.clone(), anchors.wristR.clone()], 'arterial', 4, 0.36);
  addFlowTrack([heart, aorticArch, abdAorta, iliacFork, anchors.hipL.clone(), anchors.ankleL.clone()], 'arterial', 5, 0.34);
  addFlowTrack([heart, aorticArch, abdAorta, iliacFork, anchors.hipR.clone(), anchors.ankleR.clone()], 'arterial', 5, 0.34);

  // Systemic Venous Return (Cobalt Blue)
  addFlowTrack([anchors.ankleL.clone(), anchors.hipL.clone(), ivcMid, rightAtrium], 'venous', 4, 0.28);
  addFlowTrack([anchors.ankleR.clone(), anchors.hipR.clone(), ivcMid, rightAtrium], 'venous', 4, 0.28);
  addFlowTrack([new T.Vector3(hc.x - 0.032, hc.y - 0.01, hc.z), new T.Vector3(hc.x - 0.030, neckCarotidY, midZ + 0.005), svcTop, rightAtrium], 'venous', 3, 0.32);

  // Pulmonary Circuit (Purple-Pink Gas Exchange Loop)
  addFlowTrack([rightAtrium, lungL, heart], 'pulmonary', 3, 0.48);
  addFlowTrack([rightAtrium, lungR, heart], 'pulmonary', 3, 0.48);

  return { group, particles };
}
