import * as THREE from 'three';

export interface TrackNode {
  s: number;
  pos: THREE.Vector3;
  forward: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  yaw: number;
  pitch: number;
  curvature: number;
  bank: number;
}

export interface TrackSample {
  pos: THREE.Vector3;
  forward: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  curvature: number;
  bank: number;
  pitch: number;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _tmpRight = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();

export class TrackGenerator {
  readonly stepMeters = 4;
  readonly nodesBehind = 16;
  readonly nodesAhead = 104;
  readonly totalNodes = 121;

  nodes: TrackNode[] = [];
  private bankStrength = 0;
  private elevationActive = false;
  private hairpinsActive = false;

  constructor() {
    this.reset(0);
  }

  setBankStrength(bankStrength: number): void {
    this.bankStrength = bankStrength;
  }

  /**
   * Smoothly enables or disables Elevation & Hairpin modifiers ahead of `currentS`
   * so existing road beneath the car never snaps or pops.
   */
  setModifiers(elevationActive: boolean, hairpinsActive: boolean, currentS: number): boolean {
    if (this.elevationActive === elevationActive && this.hairpinsActive === hairpinsActive) {
      return false;
    }
    this.elevationActive = elevationActive;
    this.hairpinsActive = hairpinsActive;

    const blendStartS = currentS + 28;
    const blendEndS = currentS + 84;

    for (let i = 1; i < this.nodes.length; i++) {
      const prev = this.nodes[i - 1];
      const curr = this.nodes[i];
      if (curr.s <= blendStartS) continue;

      const ramp = THREE.MathUtils.smoothstep(curr.s, blendStartS, blendEndS);
      const targetCurv = this.computeCurvature(curr.s);
      const targetPitch = this.computePitch(curr.s);

      curr.curvature = THREE.MathUtils.lerp(curr.curvature, targetCurv, ramp);
      curr.pitch = THREE.MathUtils.lerp(curr.pitch, targetPitch, ramp);
      curr.yaw = prev.yaw + curr.curvature * this.stepMeters;

      const cosPitch = Math.cos(curr.pitch);
      curr.forward
        .set(
          Math.sin(curr.yaw) * cosPitch,
          Math.sin(curr.pitch),
          -Math.cos(curr.yaw) * cosPitch
        )
        .normalize();

      curr.pos.copy(prev.pos).addScaledVector(curr.forward, this.stepMeters);

      const normCurve = THREE.MathUtils.clamp(curr.curvature / 0.022, -1, 1);
      curr.bank = -normCurve * this.bankStrength;

      _tmpRight.crossVectors(curr.forward, WORLD_UP).normalize();
      _tmpNormal.crossVectors(_tmpRight, curr.forward).normalize();
      curr.right
        .copy(_tmpRight)
        .multiplyScalar(Math.cos(curr.bank))
        .addScaledVector(_tmpNormal, Math.sin(curr.bank))
        .normalize();
      curr.normal.crossVectors(curr.right, curr.forward).normalize();
    }

    return true;
  }

  reset(startS = 0): void {
    this.nodes = [];
    const origin = new THREE.Vector3(0, 0, 0);
    let yaw = 0;
    let prevNode: TrackNode | null = null;

    const firstS = startS - this.nodesBehind * this.stepMeters;
    for (let i = 0; i < this.totalNodes; i++) {
      const s = firstS + i * this.stepMeters;
      const curvature = this.computeCurvature(s);
      const pitch = this.computePitch(s);

      if (prevNode) {
        yaw += curvature * this.stepMeters;
      }

      const node = this.createNode(s, prevNode ? prevNode.pos : origin, yaw, pitch, curvature, prevNode !== null);
      this.nodes.push(node);
      prevNode = node;
    }
  }

  private computeCurvature(s: number): number {
    if (s < 30) return 0;
    const fadeIn = THREE.MathUtils.smoothstep(s, 30, 110);
    const c1 = Math.sin(s * 0.0082) * 0.0095;
    const c2 = Math.sin(s * 0.0195 + 1.3) * 0.0055;
    const c3 = Math.cos(s * 0.0041 + 0.6) * 0.0065;
    let base = (c1 + c2 + c3) * fadeIn;

    if (this.hairpinsActive) {
      // Carves sharper hairpins and tighter rhythmic S-bends
      const hairpinWave = Math.sin(s * 0.026 + 0.8) * 0.0125;
      base = base * 1.65 + hairpinWave * fadeIn;
    }
    return THREE.MathUtils.clamp(base, -0.028, 0.028);
  }

  private computePitch(s: number): number {
    if (s < 40) return 0;
    const fadeIn = THREE.MathUtils.smoothstep(s, 40, 130);
    if (!this.elevationActive) {
      // Gentle baseline coastal undulation
      const gentle = Math.sin(s * 0.009) * 0.045 + Math.sin(s * 0.019 + 2.1) * 0.025;
      return THREE.MathUtils.clamp(gentle * fadeIn, -0.09, 0.09);
    }

    // Dramatic rolling hills & steep crests when Elevation Track Rule is active
    const hills =
      Math.sin(s * 0.014) * 0.145 +
      Math.sin(s * 0.036 + 1.4) * 0.115 +
      Math.cos(s * 0.052) * 0.055;
    return THREE.MathUtils.clamp(hills * fadeIn, -0.27, 0.25);
  }

  private createNode(
    s: number,
    refPos: THREE.Vector3,
    yaw: number,
    pitch: number,
    curvature: number,
    advance: boolean
  ): TrackNode {
    const cosPitch = Math.cos(pitch);
    const forward = new THREE.Vector3(
      Math.sin(yaw) * cosPitch,
      Math.sin(pitch),
      -Math.cos(yaw) * cosPitch
    ).normalize();

    const pos = advance
      ? refPos.clone().addScaledVector(forward, this.stepMeters)
      : refPos.clone();

    const normCurve = THREE.MathUtils.clamp(curvature / 0.022, -1, 1);
    const bank = -normCurve * this.bankStrength;

    const flatRight = new THREE.Vector3().crossVectors(forward, WORLD_UP).normalize();
    const flatNormal = new THREE.Vector3().crossVectors(flatRight, forward).normalize();

    const right = flatRight
      .clone()
      .multiplyScalar(Math.cos(bank))
      .addScaledVector(flatNormal, Math.sin(bank))
      .normalize();

    const normal = new THREE.Vector3().crossVectors(right, forward).normalize();

    return {
      s,
      pos,
      forward,
      right,
      normal,
      yaw,
      pitch,
      curvature,
      bank,
    };
  }

  advanceTo(playerS: number): boolean {
    let shifted = false;
    while (this.nodes.length >= 2 && playerS > this.nodes[this.nodesBehind + 1].s) {
      const recycled = this.nodes.shift()!;
      const last = this.nodes[this.nodes.length - 1];
      const nextS = last.s + this.stepMeters;
      const curvature = this.computeCurvature(nextS);
      const pitch = this.computePitch(nextS);
      const yaw = last.yaw + curvature * this.stepMeters;

      const cosPitch = Math.cos(pitch);
      recycled.s = nextS;
      recycled.yaw = yaw;
      recycled.pitch = pitch;
      recycled.curvature = curvature;

      recycled.forward
        .set(
          Math.sin(yaw) * cosPitch,
          Math.sin(pitch),
          -Math.cos(yaw) * cosPitch
        )
        .normalize();

      recycled.pos.copy(last.pos).addScaledVector(recycled.forward, this.stepMeters);

      const normCurve = THREE.MathUtils.clamp(curvature / 0.022, -1, 1);
      recycled.bank = -normCurve * this.bankStrength;

      _tmpRight.crossVectors(recycled.forward, WORLD_UP).normalize();
      _tmpNormal.crossVectors(_tmpRight, recycled.forward).normalize();

      recycled.right
        .copy(_tmpRight)
        .multiplyScalar(Math.cos(recycled.bank))
        .addScaledVector(_tmpNormal, Math.sin(recycled.bank))
        .normalize();
      recycled.normal.crossVectors(recycled.right, recycled.forward).normalize();

      this.nodes.push(recycled);
      shifted = true;
    }
    return shifted;
  }

  refreshBanking(): void {
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const normCurve = THREE.MathUtils.clamp(node.curvature / 0.022, -1, 1);
      node.bank = -normCurve * this.bankStrength;

      _tmpRight.crossVectors(node.forward, WORLD_UP).normalize();
      _tmpNormal.crossVectors(_tmpRight, node.forward).normalize();

      node.right
        .copy(_tmpRight)
        .multiplyScalar(Math.cos(node.bank))
        .addScaledVector(_tmpNormal, Math.sin(node.bank))
        .normalize();
      node.normal.crossVectors(node.right, node.forward).normalize();
    }
  }

  rebaseOrigin(offset: THREE.Vector3): void {
    for (let i = 0; i < this.nodes.length; i++) {
      this.nodes[i].pos.sub(offset);
    }
  }

  sampleAtS(s: number, out: TrackSample): boolean {
    const first = this.nodes[0];
    const last = this.nodes[this.nodes.length - 1];
    if (!first || !last) return false;

    const clampedS = THREE.MathUtils.clamp(s, first.s, last.s - 0.001);
    const floatIdx = (clampedS - first.s) / this.stepMeters;
    const idx = Math.max(0, Math.min(this.nodes.length - 2, Math.floor(floatIdx)));
    const alpha = floatIdx - idx;

    const a = this.nodes[idx];
    const b = this.nodes[idx + 1];

    out.pos.lerpVectors(a.pos, b.pos, alpha);
    out.forward.lerpVectors(a.forward, b.forward, alpha).normalize();
    out.right.lerpVectors(a.right, b.right, alpha).normalize();
    out.normal.lerpVectors(a.normal, b.normal, alpha).normalize();
    out.curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, alpha);
    out.bank = THREE.MathUtils.lerp(a.bank, b.bank, alpha);
    out.pitch = THREE.MathUtils.lerp(a.pitch, b.pitch, alpha);
    return true;
  }
}
