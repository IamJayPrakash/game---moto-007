import { ROAD_HALF_WIDTH } from '../config.js';

const GRAVITY = 9.81;

/**
 * Custom lightweight MotoGP superbike dynamics (zero external physics library).
 * Runs in curvilinear route space (s = distance along pass, d = lateral offset, yaw = heading relative to road).
 */
export class BikePhysics {
  constructor(route, spec) {
    this.route = route;
    this.spec = spec;
    this.sampleBuf = {};
    this.reset();
  }

  setSpec(spec) {
    this.spec = spec;
  }

  reset(startS = 26, startD = 0) {
    this.s = startS;
    this.d = startD;
    this.speed = 0; // m/s
    this.yawRel = 0; // heading relative to road tangent (radians, + = left, - = right)
    this.lean = 0; // radians (+ = leaning right, - = leaning left)
    this.leanVel = 0;
    this.pitch = 0; // radians (+ = wheelie nose up, - = brake dive)
    this.pitchVel = 0;
    this.steerVis = 0;
    this.wheelSpin = 0;

    this.gear = 1;
    this.rpm = this.spec?.idleRpm || 1450;
    this.shiftTimer = 0;
    this.popTimer = 0;

    this.slip = 0; // 0..1 rear slide / tire scrub
    this.boost = 0.55; // start with partial boost ready to try
    this.boosting = false;
    this.boostActive = 0;

    this.brakeInput = 0;
    this.throttleInput = 0;
    this.scrapeIntensity = 0;
    this.offRoad = false;
    this.finished = false;
    this.wrongWay = false;
    this.stuckTimer = 0;
    this.autoRecovered = false;

    this.worldX = 0;
    this.worldY = 0;
    this.worldZ = 0;
    this.worldYaw = 0;
    this.roadSample = this.route.sample(this.s, this.sampleBuf);
    this._syncWorld();
  }

  recover() {
    this.d = Math.max(-ROAD_HALF_WIDTH * 0.45, Math.min(ROAD_HALF_WIDTH * 0.45, this.d * 0.25));
    this.yawRel = 0;
    this.lean = 0;
    this.leanVel = 0;
    this.pitch = 0;
    this.speed = Math.min(this.speed, 16);
    this.slip = 0;
    this.stuckTimer = 0;
    this._syncWorld();
  }

  shiftUp() {
    const maxGears = this.spec?.gearRatios?.length || 6;
    if (this.gear < maxGears && this.shiftTimer <= 0) {
      this.gear++;
      this.shiftTimer = this.spec?.bodyStyle === 'cruiser' ? 0.14 : 0.085;
      this.popTimer = 0.19;
    }
  }

  shiftDown() {
    if (this.gear > 1 && this.shiftTimer <= 0) {
      this.gear--;
      this.shiftTimer = 0.075;
      this.popTimer = 0.24;
    }
  }

  step(dt, input, transmission = 'auto', wetGrip = 1.0) {
    const spec = this.spec;
    const sample = this.route.sample(this.s, this.sampleBuf);

    const throttle = Math.max(0, Math.min(1, input.throttle || 0));
    const brake = Math.max(0, Math.min(1, input.brake || 0));
    const steerIn = Math.max(-1, Math.min(1, input.steer || 0)); // + = right, - = left
    const drift = Boolean(input.handbrake);
    const wantBoost = Boolean(input.boost);

    this.throttleInput = throttle;
    this.brakeInput = brake;
    this.scrapeIntensity = 0;

    if (this.shiftTimer > 0) this.shiftTimer = Math.max(0, this.shiftTimer - dt);
    if (this.popTimer > 0) this.popTimer = Math.max(0, this.popTimer - dt);

    // Boost logic
    if (wantBoost && this.boost > 0.06 && throttle > 0.1 && this.speed > 8) {
      this.boosting = true;
    } else if (!wantBoost || this.boost <= 0.01) {
      this.boosting = false;
    }
    if (this.boosting) {
      this.boost = Math.max(0, this.boost - dt * 0.26);
      this.boostActive = Math.min(1, this.boostActive + dt * 8);
    } else {
      this.boostActive = Math.max(0, this.boostActive - dt * 6);
    }

    // Charge boost through carving high lean angles & drafting speed
    const leanRatio = Math.abs(this.lean) / ((spec.leanMaxDeg * Math.PI) / 180);
    if (!this.boosting && this.speed > 18) {
      this.boost = Math.min(1, this.boost + dt * (0.018 + leanRatio * 0.085 + (this.speed > 58 ? 0.03 : 0)));
    }

    // Longitudinal forces
    const maxSpeedMs = (spec.maxSpeedKmh / 3.6) * (this.boosting ? 1.13 : 1.0);
    // Clamp speedRatio >= 0 so Math.pow(speedRatio, 2.4) NEVER returns NaN when reversing/stopped!
    const speedRatio = Math.max(0, Math.min(1.2, this.speed / (spec.maxSpeedKmh / 3.6)));
    const powerCut = this.shiftTimer > 0 ? 0.15 : 1.0;

    // Torque drops smoothly in top gears, punches brutally off the line
    const gearPunch = 1.38 - (this.gear - 1) * 0.125;
    let accel = 0;
    if (throttle > 0) {
      // If slightly rolling backward and player hits gas, apply strong forward braking torque first!
      if (this.speed < 0) {
        accel += throttle * 26.0;
      } else {
        const topFade = Math.max(0, 1 - Math.pow(speedRatio / (this.boosting ? 1.15 : 1.02), 2.4));
        accel += throttle * 15.8 * spec.accel * gearPunch * (0.42 + 0.58 * topFade) * powerCut;
      }
    }
    if (this.boosting) {
      accel += 10.5 * spec.accel;
    }

    // Braking (strong MotoGP carbon-ceramic stop — cleanly stops at 0; brief gentle reverse if re-held)
    if (brake > 0) {
      if (this.speed > 0.35) {
        accel -= brake * 30.0 * spec.brake * (this.offRoad ? 0.65 : 1.0);
      } else if (this.speed >= -0.05) {
        this.speed = 0;
        accel = 0;
      }
    }

    // Engine braking + aerodynamic drag
    const aeroDrag = 0.0021 * this.speed * Math.abs(this.speed);
    const rolling = this.offRoad ? 5.8 : 0.72;
    accel -= Math.sign(this.speed) * (aeroDrag + (Math.abs(this.speed) > 0.2 ? rolling : 0));

    // Subtle downhill gravity assist when moving (never creeps bike away when stopped!)
    if (Math.abs(this.speed) > 0.45 && brake < 0.1) {
      accel -= sample.ty * GRAVITY * 0.42;
    }

    // Speed-sensitive lean scrub
    if (drift && this.speed > 10) {
      accel -= 4.8;
    }

    const prevSpeed = this.speed;
    this.speed += accel * dt;
    // Prevent braking from jumping straight into reverse in a single frame
    if (brake > 0 && prevSpeed > 0 && this.speed < 0) this.speed = 0;
    if (!Number.isFinite(this.speed)) this.speed = 0;
    this.speed = Math.max(-6, Math.min(maxSpeedMs, this.speed));
    if (Math.abs(this.speed) < 0.14 && throttle < 0.05) this.speed = 0;

    // --- MotoGP lean dynamics ---
    const maxLeanRad = (spec.leanMaxDeg * Math.PI) / 180;
    const steerScale = Math.min(1, Math.abs(this.speed) / 7.5);
    const targetLean = steerIn * maxLeanRad * (0.35 + 0.65 * steerScale) * (drift ? 1.06 : 1.0);

    // Crisp spring-damper lean transition with stronger high-speed self-centering damping
    const isReleasing = Math.abs(steerIn) < 0.08;
    const speedStab = 1 + Math.min(0.65, Math.abs(this.speed) / 110);
    const stiffness = (this.speed > 20 ? 34 : 28) * spec.turnRate * (isReleasing ? 1.18 : 1.0);
    const damping = (isReleasing ? 13.8 : 11.2) * (spec.stability || 1.0) * speedStab;
    const leanAcc = (targetLean - this.lean) * stiffness - this.leanVel * damping;
    this.leanVel += leanAcc * dt;
    this.lean += this.leanVel * dt;
    this.lean = Math.max(-maxLeanRad * 1.08, Math.min(maxLeanRad * 1.08, this.lean));

    // Visual handlebar counter-steer wobble at turn-in
    this.steerVis += ((steerIn * 0.72 - this.leanVel * 0.12) - this.steerVis) * Math.min(1, dt * 14);

    // Turning rate: bikes lean into curves, 3/4-wheelers (buggy, auto, carriage, sidecar) steer crisply with gentle body roll!
    const signSpd = this.speed >= -0.1 ? 1 : -1;
    const absSpd = Math.abs(this.speed);
    const isMultiWheel = spec.bodyStyle === 'buggy' || spec.bodyStyle === 'auto' || spec.bodyStyle === 'carriage' || spec.bodyStyle === 'sidecar' || spec.bodyStyle === 'tractor' || spec.bodyStyle === 'trolley' || spec.bodyStyle === 'corvette' || spec.bodyStyle === 'mustang';
    const turnAngle = isMultiWheel
      ? steerIn * 0.88 * (0.35 + 0.65 * steerScale) * (drift ? 1.10 : 1.0)
      : this.lean;
    const effGrip = spec.grip * wetGrip;
    const highSpeedTurn = (Math.tan(turnAngle) * 1.18 * effGrip) / Math.max(absSpd, 10.5) * absSpd * 0.24;
    const lowSpeedTurn = steerIn * 1.65 * Math.min(1, absSpd / 6) * Math.max(0, 1 - absSpd / 28);
    let yawRate = (highSpeedTurn + lowSpeedTurn * 0.7) * (drift ? 1.38 : 1.0) * signSpd;

    // Curvature of the road turns tangent relative to world, so subtract from relative yaw
    // Our heading convention: heading 0 is -Z, positive heading rotates CCW (left),
    // positive steerIn = RIGHT = negative yaw!
    const worldYawDelta = -yawRate;
    const roadCurvDelta = sample.curv * this.speed * Math.cos(this.yawRel);
    this.yawRel += (worldYawDelta - roadCurvDelta) * dt;

    // Gentle self-alignment at low speeds or reversing so rider can NEVER get stuck sideways!
    if (absSpd < 5.0) {
      this.yawRel *= Math.max(0, 1 - dt * 2.2);
    }

    // Clamp yawRel tightly enough to keep bike pointed smoothly along the pass!
    this.yawRel = Math.max(-0.92, Math.min(0.92, this.yawRel));
    this.wrongWay = Math.abs(this.yawRel) > 0.72;

    // Advance along road spline
    const ds = this.speed * Math.cos(this.yawRel) * dt;
    const dd = -this.speed * Math.sin(this.yawRel) * dt; // +yawRel = left = -d

    this.s += ds;
    this.d += dd;

    if (this.s < 0) {
      this.s = 0;
      if (this.speed < 0) this.speed = 0;
    }
    const finishS = this.route.length - 18; // Exact position of the checkered Finish Arch!
    if (this.s >= finishS) {
      this.s = finishS;
      this.finished = true;
    }

    // Smooth rail-slide guardrail deflection (ZERO high-speed ping-pong bounce across the road!)
    const shoulder = ROAD_HALF_WIDTH - 0.15;
    const wall = ROAD_HALF_WIDTH + 0.50;
    this.offRoad = Math.abs(this.d) > shoulder;
    this.autoRecovered = false;

    const slideBackYaw = Math.max(0.025, 0.058 - Math.min(0.026, absSpd / 4200));
    if (this.d > wall) {
      this.d = wall - 0.04;
      // Align vehicle smoothly parallel to the road (gentle inward release if steering away!)
      const targetYaw = steerIn < -0.1 ? Math.max(0.075, slideBackYaw + 0.045) : slideBackYaw;
      if (this.yawRel < targetYaw) this.yawRel += (targetYaw - this.yawRel) * Math.min(1, dt * 18);
      else this.yawRel *= Math.max(0, 1 - dt * 10);
      this.speed = Math.max(0, this.speed * Math.max(0.95, 1 - dt * 0.28));
      // Only damp lean/velocity pushing INTO the rail — never fight the rider steering away!
      if (this.lean > 0) this.lean *= Math.max(0, 1 - dt * 12);
      if (this.leanVel > 0) this.leanVel *= 0.2;
      this.scrapeIntensity = Math.min(1, Math.max(0.25, this.speed / 30));
    } else if (this.d < -wall) {
      this.d = -wall + 0.04;
      const targetYaw = steerIn > 0.1 ? -Math.max(0.075, slideBackYaw + 0.045) : -slideBackYaw;
      if (this.yawRel > targetYaw) this.yawRel += (targetYaw - this.yawRel) * Math.min(1, dt * 18);
      else this.yawRel *= Math.max(0, 1 - dt * 10);
      this.speed = Math.max(0, this.speed * Math.max(0.95, 1 - dt * 0.28));
      if (this.lean < 0) this.lean *= Math.max(0, 1 - dt * 12);
      if (this.leanVel < 0) this.leanVel *= 0.2;
      this.scrapeIntensity = Math.min(1, Math.max(0.25, this.speed / 30));
    }

    // Auto-fix stuck detector: if trapped near edge with low speed while pressing input -> auto-recover!
    const tryingMove = throttle > 0.2 || brake > 0.2 || Math.abs(steerIn) > 0.2;
    if (tryingMove && this.offRoad && absSpd < 2.2) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.1) {
        this.recover();
        this.speed = 12; // smooth rolling recovery back into lane!
        this.autoRecovered = true;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2.5);
    }

    // Subtle self-centering assist if sliding off road
    if (this.offRoad && this.speed > 4) {
      this.speed *= 1 - dt * 0.35;
    }

    // Rear tire slip (visual skids & smoke + audio scrub)
    const targetSlip = drift && absSpd > 9
      ? 0.9
      : Math.max(0, (leanRatio - 0.78) * 2.1 + (brake > 0.7 && absSpd > 18 ? 0.55 : 0));
    this.slip += (Math.min(1, targetSlip) - this.slip) * Math.min(1, dt * 10);

    // Wheelie & stoppie pitch physics (multi-wheelers stay solidly planted!)
    const pitchScale = isMultiWheel ? 0.20 : spec.bodyStyle === 'cruiser' ? 0.36 : 1.0;
    let targetPitch = 0;
    if (throttle > 0.45 && this.gear <= 3 && absSpd > 5) {
      targetPitch += (throttle - 0.35) * (0.24 - (this.gear - 1) * 0.065) * (this.boosting ? 1.45 : 1.0) * pitchScale;
    }
    if (this.boosting && absSpd > 12) targetPitch += 0.1 * pitchScale;
    if (brake > 0.25 && absSpd > 4) {
      targetPitch -= brake * 0.14 * (spec.bodyStyle === 'cruiser' ? 0.65 : 1.0);
    }
    const pitchAcc = (targetPitch - this.pitch) * 26 - this.pitchVel * 7.5;
    this.pitchVel += pitchAcc * dt;
    this.pitch += this.pitchVel * dt;
    this.pitch = Math.max(-0.18, Math.min(0.32, this.pitch));

    // Wheel rotation
    this.wheelSpin += (this.speed / 0.315) * dt;

    // 5- or 6-speed RPM calculation (supports low-revving single-cylinder cruisers!)
    const idleRpm = spec.idleRpm || 1450;
    const maxGears = spec.gearRatios.length;
    const rpmScale = spec.rpmScale || 84;
    const ratio = spec.gearRatios[Math.min(this.gear, maxGears) - 1] * spec.finalDrive;
    const rawRpm = idleRpm + Math.abs(this.speed) * ratio * rpmScale;
    const targetRpm = Math.min(spec.redlineRpm * 1.03, Math.max(idleRpm, rawRpm));
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * (spec.bodyStyle === 'cruiser' ? 11 : 18));

    if (transmission === 'auto' && this.shiftTimer <= 0) {
      if (this.speed <= 0.5 && this.gear > 1) {
        this.gear = 1;
      } else if (this.gear < maxGears && this.rpm > spec.redlineRpm * 0.94 && throttle > 0.25) {
        this.shiftUp();
      } else if (this.gear > 1 && this.rpm < spec.redlineRpm * 0.48 && absSpd > 2) {
        this.shiftDown();
      }
    }

    // Recompute exact world coordinates
    this.roadSample = this.route.sample(this.s, this.sampleBuf);
    this._syncWorld();
  }

  _syncWorld() {
    const rs = this.roadSample;
    const bk = Math.sin(rs.bank);
    this.worldX = rs.x + rs.rx * this.d;
    this.worldY = rs.y + this.d * bk;
    this.worldZ = rs.z + rs.rz * this.d;
    this.worldYaw = rs.heading + this.yawRel;
  }

  getSpeedKmh() {
    return Math.abs(this.speed) * 3.6;
  }

  getLeanDeg() {
    return (this.lean * 180) / Math.PI;
  }
}

/** Smooth spline-following AI MotoGP rival */
export class RivalAI {
  constructor(route, spec, index, total) {
    this.route = route;
    this.spec = spec;
    this.index = index;
    this.s = 36 + index * 9;
    this.baseLane = ((index % 2 === 0 ? -1 : 1) * (1.2 + (index % 3) * 0.75));
    this.d = this.baseLane;
    this.speed = 0;
    this.lean = 0;
    this.wheelSpin = 0;
    this.brake = 0;
    this.pitch = 0;
    this.sampleBuf = {};
    this.skill = spec.skill || (0.86 + (index / Math.max(1, total)) * 0.12);
    this.worldX = 0;
    this.worldY = 0;
    this.worldZ = 0;
    this.worldYaw = 0;
    this.finished = false;
    this.finishTime = null;
    this._sync();
  }

  reset() {
    // Tight staggered MotoGP starting grid clearly visible ahead of the player (player s = 26)!
    this.s = 32 + this.index * 5.2;
    this.baseLane = (this.index % 2 === 0 ? -1 : 1) * (1.25 + (this.index % 3) * 0.6);
    this.d = this.baseLane;
    this.speed = 0;
    this.lean = 0;
    this.brake = 0;
    this.pitch = 0;
    this.finished = false;
    this.finishTime = null;
    this._sync();
  }

  update(dt, playerS, started, raceTime = 0) {
    if (!started) {
      this._sync();
      return;
    }
    const look = this.route.sample(this.s + 65, this.sampleBuf);
    const cur = this.route.sample(this.s, this.sampleBuf);
    const curvAhead = Math.max(Math.abs(look.curv), Math.abs(cur.curv));

    // Fair, exciting MotoGP pack pace (215–255 km/h straights, braking realistically for bends)
    let targetSpeed = (242 / 3.6) * this.skill;
    if (curvAhead > 0.0045) targetSpeed *= 0.52;
    else if (curvAhead > 0.003) targetSpeed *= 0.70;
    else if (curvAhead > 0.0018) targetSpeed *= 0.85;

    // Smart pack rubber-banding keeps rivals visibly racing wheel-to-wheel!
    const gap = this.s - playerS;
    if (gap > 160) targetSpeed *= 0.60;
    else if (gap > 90) targetSpeed *= 0.76;
    else if (gap < -120) targetSpeed *= 1.18;
    else if (gap < -60) targetSpeed *= 1.07;

    const diff = targetSpeed - this.speed;
    if (diff > 0) {
      this.speed += Math.min(diff, 9.8 * dt);
      this.brake = Math.max(0, this.brake - dt * 5);
      this.pitch += (0.04 - this.pitch) * Math.min(1, dt * 6);
    } else {
      this.speed += Math.max(diff, -18.0 * dt);
      this.brake = Math.min(1, Math.abs(diff) / 14);
      this.pitch += (-0.07 - this.pitch) * Math.min(1, dt * 8);
    }

    const finishS = this.route.length - 18;
    this.s = Math.min(finishS, this.s + this.speed * dt);
    if (this.s >= finishS && !this.finished) {
      this.finished = true;
      this.finishTime = raceTime;
    }
    // Hug the apex smoothly!
    const apexShift = -Math.sign(cur.curv) * Math.min(2.6, Math.abs(cur.curv) * 620);
    const targetD = Math.max(-ROAD_HALF_WIDTH + 1.2, Math.min(ROAD_HALF_WIDTH - 1.2, this.baseLane * 0.45 + apexShift));
    this.d += (targetD - this.d) * Math.min(1, dt * 2.2);

    const targetLean = Math.max(-0.92, Math.min(0.92, -cur.curv * this.speed * 1.45));
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 6.5);
    this.wheelSpin += (this.speed / 0.315) * dt;
    this._sync();
  }

  _sync() {
    const rs = this.route.sample(this.s, this.sampleBuf);
    const bk = Math.sin(rs.bank);
    this.worldX = rs.x + rs.rx * this.d;
    this.worldY = rs.y + this.d * bk;
    this.worldZ = rs.z + rs.rz * this.d;
    this.worldYaw = rs.heading;
  }
}
