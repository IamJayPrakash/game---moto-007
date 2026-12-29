import { STAGES, BIKES, MODES, SKY_PRESETS, QUALITY_PRESETS, formatTime } from '../config.js';

export class HUD {
  constructor(route, callbacks) {
    this.route = route;
    this.cb = callbacks;

    this.hud = document.getElementById('hud');
    this.overlay = document.getElementById('overlay');

    this.elStanding = document.getElementById('standing');
    this.elRank = document.getElementById('rank');
    this.elPlace = document.getElementById('place');
    this.elNext = document.getElementById('nextStage');
    this.elRemain = document.getElementById('remain');
    this.elProgress = document.getElementById('progress');
    this.elStageBanner = document.getElementById('stageBanner');

    this.elTimer = document.getElementById('timer');
    this.elDiscipline = document.getElementById('discipline');
    this.elChrono = document.getElementById('chrono');
    this.elBestNote = document.getElementById('bestNote');
    this.elTopCenter = document.getElementById('topCenter');
    this.elTurnWarn = document.getElementById('turnWarn');
    this.elTcLabel = document.getElementById('tcLabel');
    this.elTcValue = document.getElementById('tcValue');
    this.elTcSub = document.getElementById('tcSub');
    this.elCamTag = document.getElementById('camTag');
    this.elSoundBtn = document.getElementById('soundBtn');
    this.elMusicBtn = document.getElementById('musicBtn');
    this.elMusicPill = document.getElementById('musicPill');
    this.elFmBtn = document.getElementById('fmBtn');
    this.elTrackName = document.getElementById('trackName');
    this.elFps = document.getElementById('fpsBadge');

    this.elRpmArc = document.getElementById('rpmArc');
    this.elRpmNeedle = document.getElementById('rpmNeedle');
    this.elBoostArc = document.getElementById('boostArc');
    this.elBoostBtn = document.getElementById('boostBtn');
    this.elTouchBoostBtn = document.getElementById('touchBoostBtn');
    this.elGear = document.getElementById('gear');
    this.elSpeed = document.getElementById('speed');
    this.elUnits = document.getElementById('units');
    this.elGearMode = document.getElementById('gearModeTag');

    this.elLeanNeedle = document.getElementById('leanNeedle');
    this.elLeanText = document.getElementById('leanText');
    this.elSignal = document.getElementById('signal');
    this.elTouch = document.getElementById('touch');
    this.elTouchShift = document.getElementById('touchShift');
    this.elOverview = document.getElementById('routeOverview');
    this.elMixerBtn = document.getElementById('mixerBtn');
    this.elMixerPanel = document.getElementById('mixerPanel');
    this.elSfxSlider = document.getElementById('sfxVolSlider');
    this.elMusicSlider = document.getElementById('musicVolSlider');
    this.elSfxPct = document.getElementById('sfxVolPct');
    this.elMusicPct = document.getElementById('musicVolPct');
    this.elFmPanel = document.getElementById('fmPanel');
    this.elFmList = document.getElementById('fmList');

    this.mapCanvas = document.getElementById('map');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.fullCanvas = document.getElementById('fullRoute');
    this.fullCtx = this.fullCanvas.getContext('2d');

    this.bannerTimer = 0;
    this.lastStage = -1;
    this.mapOpen = false;

    this._buildTachTicks();
    this._bindButtons();
  }

  _buildTachTicks() {
    const ticks = document.getElementById('rpmTicks');
    const nums = document.getElementById('rpmNums');
    if (!ticks || !nums) return;
    // Sweep from 135 deg (0k) to 405 deg (16k) -> 270 deg span!
    const cx = 132, cy = 132, rOut = 117;
    let tickSvg = '';
    let numSvg = '';
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const deg = 135 + t * 270;
      const rad = (deg * Math.PI) / 180;
      const major = k % 2 === 0;
      const rIn = major ? 105 : 111;
      const x1 = cx + Math.cos(rad) * rOut;
      const y1 = cy + Math.sin(rad) * rOut;
      const x2 = cx + Math.cos(rad) * rIn;
      const y2 = cy + Math.sin(rad) * rIn;
      const stroke = k >= 14 ? '#ff6a58' : '#ffffff';
      tickSvg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${major ? 1.8 : 0.9}" />`;
      if (major) {
        const rn = 90;
        const nx = cx + Math.cos(rad) * rn;
        const ny = cy + Math.sin(rad) * rn + 4.5;
        numSvg += `<text x="${nx.toFixed(1)}" y="${ny.toFixed(1)}" fill="${k >= 14 ? '#ff8575' : '#eef1f4'}">${k}</text>`;
      }
    }
    ticks.innerHTML = tickSvg;
    nums.innerHTML = numSvg;
  }

  _bindButtons() {
    this.hud.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-do]');
      if (!btn) return;
      const act = btn.getAttribute('data-do');
      if (act === 'map') {
        this.toggleMap();
        return;
      }
      this.cb.onAction(act);
    });
  }

  toggleMap(force) {
    this.mapOpen = typeof force === 'boolean' ? force : !this.mapOpen;
    this.elOverview.hidden = !this.mapOpen;
  }

  toggleMixer(force) {
    if (!this.elMixerPanel) return;
    const open = typeof force === 'boolean' ? force : this.elMixerPanel.hidden;
    this.elMixerPanel.hidden = !open;
    if (open && this.elFmPanel) this.elFmPanel.hidden = true;
    this.elMixerBtn?.setAttribute('aria-pressed', String(open));
  }

  toggleFMPanel(force) {
    if (!this.elFmPanel) return;
    const open = typeof force === 'boolean' ? force : this.elFmPanel.hidden;
    this.elFmPanel.hidden = !open;
    if (open && this.elMixerPanel) {
      this.elMixerPanel.hidden = true;
      this.elMixerBtn?.setAttribute('aria-pressed', 'false');
    }
  }

  renderFMStations(stations, activeIdx = -1, fmMode = false) {
    if (!this.elFmList) return;
    if (!stations.length) {
      this.elFmList.innerHTML = '<div class="fmStatus">No live FM streams reachable right now.<br/>Try again or enjoy Built-in Music!</div>';
      return;
    }
    this.elFmList.innerHTML = stations
      .map(
        (s, i) =>
          `<button class="fmItem ${fmMode && i === activeIdx ? 'active' : ''}" data-fm-idx="${i}"><span>${s.name}</span><span class="fmFreq">${s.freq || 'LIVE'}</span></button>`
      )
      .join('');
    this.elFmList.querySelectorAll('[data-fm-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onSelectFM?.(Number(btn.getAttribute('data-fm-idx')));
      });
    });
  }

  showHUD(show) {
    this.hud.hidden = !show;
    if (!show && this.elTurnWarn) {
      this.elTurnWarn.hidden = true;
      this.elTurnWarn.textContent = '';
    }
    if (!show) {
      if (this.elMixerPanel) this.elMixerPanel.hidden = true;
      if (this.elFmPanel) this.elFmPanel.hidden = true;
      this.elMixerBtn?.setAttribute('aria-pressed', 'false');
    }
  }

  setSignal(text) {
    if (!text) {
      this.elSignal.hidden = true;
      this.elSignal.textContent = '';
    } else {
      this.elSignal.hidden = false;
      this.elSignal.textContent = text;
    }
  }

  syncSettings(settings, camLabel, trackName, fmMode = false) {
    this.elSoundBtn.setAttribute('aria-pressed', String(settings.sound));
    this.elMusicBtn.setAttribute('aria-pressed', String(settings.music));
    if (this.elMusicPill) this.elMusicPill.setAttribute('aria-pressed', String(settings.music));
    if (this.elFmBtn) this.elFmBtn.setAttribute('aria-pressed', String(fmMode));
    if (this.elTrackName && trackName) this.elTrackName.textContent = settings.music ? trackName : `${trackName} · Muted`;
    const sfxPct = Math.round((settings.sfxVolume ?? 0.78) * 100);
    const musPct = Math.round((settings.musicVolume ?? 0.50) * 100);
    if (this.elSfxSlider) this.elSfxSlider.value = String(sfxPct);
    if (this.elMusicSlider) this.elMusicSlider.value = String(musPct);
    if (this.elSfxPct) this.elSfxPct.textContent = `${sfxPct}%`;
    if (this.elMusicPct) this.elMusicPct.textContent = `${musPct}%`;
    this.elUnits.textContent = settings.units === 'mph' ? 'mph' : 'km/h';
    this.elGearMode.textContent = settings.transmission === 'manual' ? 'MAN' : 'AUTO';
    this.elCamTag.textContent = camLabel;

    const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
    const showTouch = settings.touchMode === 'on' || (settings.touchMode === 'auto' && isTouchDevice);
    this.elTouch.hidden = !showTouch;
    this.elTouchShift.hidden = settings.transmission !== 'manual';
  }

  update({ bike, rivals, trafficCars, trafficScore, trafficCombo, settings, mode, raceTime, bestTime, rank, fps }) {
    // Stage & progress
    const stIdx = this.route.stageIndexAt(bike.s);
    const st = STAGES[stIdx];
    const nextSt = STAGES[Math.min(STAGES.length - 1, stIdx + 1)];
    if (stIdx !== this.lastStage) {
      this.lastStage = stIdx;
      this.elPlace.textContent = st.name;
      this.elStageBanner.textContent = st.desc;
      this.bannerTimer = 3.2;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= 0.016;
      if (this.bannerTimer <= 0) this.elStageBanner.textContent = '';
    }
    this.elNext.textContent = stIdx < STAGES.length - 1 ? nextSt.name : 'Finish';
    const finishDist = Math.max(0, (this.route.length - 18) - bike.s);
    const remKm = finishDist / 1000;
    this.elRemain.textContent = finishDist < 1000 ? `${Math.round(finishDist)} m` : `${remKm.toFixed(1)} km`;
    this.elProgress.style.width = `${Math.min(100, (bike.s / (this.route.length - 18)) * 100).toFixed(1)}%`;

    // Upcoming finish countdown or sharp-curve warning pill (Strada-style!)
    if (this.elTurnWarn) {
      if (finishDist <= 550 && finishDist > 0) {
        const label =
          finishDist <= 80 ? 'FINISH LINE'
            : finishDist <= 150 ? '100 m TO FINISH'
              : finishDist <= 300 ? '250 m TO FINISH'
                : '500 m TO FINISH';
        this.elTurnWarn.textContent = label;
        this.elTurnWarn.classList.add('finish');
        this.elTurnWarn.hidden = false;
      } else {
        let maxCurv = 0;
        let maxAbs = 0;
        for (let off = 55; off <= 120; off += 16) {
          const sp = this.route.sample(Math.min(this.route.length - 18, bike.s + off));
          const ac = Math.abs(sp.curv);
          if (ac > maxAbs) {
            maxAbs = ac;
            maxCurv = sp.curv;
          }
        }
        if (maxAbs > 0.0034 && bike.getSpeedKmh() > 65) {
          const dirLeft = maxCurv > 0;
          const severe = maxAbs > 0.0046;
          this.elTurnWarn.textContent = dirLeft
            ? (severe ? '« HAIRPIN LEFT' : '« SHARP LEFT')
            : (severe ? 'HAIRPIN RIGHT »' : 'SHARP RIGHT »');
          this.elTurnWarn.classList.remove('finish');
          this.elTurnWarn.hidden = false;
        } else {
          this.elTurnWarn.hidden = true;
          this.elTurnWarn.textContent = '';
          this.elTurnWarn.classList.remove('finish');
        }
      }
    }

    // Standing / timer visibility
    this.elStanding.hidden = mode !== 'race';
    if (mode === 'race') this.elRank.textContent = String(rank);

    const timed = mode === 'race' || mode === 'time';
    this.elTimer.hidden = mode !== 'race';
    if (mode === 'race') {
      this.elDiscipline.textContent = 'Road Race';
      this.elChrono.textContent = formatTime(raceTime);
      this.elBestNote.textContent = bestTime ? `PB ${formatTime(bestTime)}` : '';
    }

    // Prominent Top-Center pill for Time Trial (impossible to miss!) & Traffic Mode!
    if (mode === 'time') {
      this.elTopCenter.hidden = false;
      this.elTcLabel.textContent = 'TIME TRIAL';
      this.elTcValue.textContent = formatTime(raceTime);
      if (bestTime) {
        const expected = (bike.s / this.route.length) * bestTime;
        const delta = raceTime - expected;
        this.elTcSub.textContent = `PB ${formatTime(bestTime)}  (${delta <= 0 ? '' : '+'}${delta.toFixed(2)}s)`;
        this.elTcSub.style.color = delta <= 0 ? '#5be88c' : '#ff8575';
      } else {
        this.elTcSub.textContent = 'TARGET 03:00.000';
        this.elTcSub.style.color = '#f4a34c';
      }
    } else if (mode === 'traffic') {
      this.elTopCenter.hidden = false;
      this.elTcLabel.textContent = trafficCombo > 1 ? `NEAR MISS ×${trafficCombo}` : 'TRAFFIC SCORE';
      this.elTcValue.textContent = trafficScore.toLocaleString();
      this.elTcSub.textContent = formatTime(raceTime);
      this.elTcSub.style.color = trafficCombo > 1 ? '#38d0ff' : 'rgba(232,236,242,0.72)';
    } else {
      this.elTopCenter.hidden = true;
    }

    // Instruments
    const kmh = bike.getSpeedKmh();
    const dispSpd = settings.units === 'mph' ? kmh * 0.621371 : kmh;
    this.elSpeed.textContent = String(Math.round(dispSpd));
    this.elGear.textContent = String(bike.gear);

    const rpmNorm = Math.max(0, Math.min(1, bike.rpm / 16000));
    const redlineRatio = bike.rpm / (bike.spec?.redlineRpm || 16000);
    this.elRpmArc.setAttribute('stroke-dasharray', `${(rpmNorm * 100).toFixed(1)} 100`);
    this.elRpmArc.setAttribute('stroke', redlineRatio > 0.88 ? '#ff4e3b' : '#ffffff');
    this.elGear.classList.toggle('shiftFlash', redlineRatio > 0.91);
    const lines = document.getElementById('speedLines');
    if (lines) {
      const spdAlpha = Math.max(0, Math.min(0.85, ((kmh - 155) / 145) * 0.52 + bike.boostActive * 0.35));
      lines.style.opacity = spdAlpha.toFixed(2);
    }
    // Needle sweeps -135 deg (0k) to +135 deg (16k)
    const needleDeg = -135 + rpmNorm * 270;
    this.elRpmNeedle.setAttribute('transform', `rotate(${needleDeg.toFixed(1)} 132 132)`);

    // Boost arc & flame buttons (both dial icon & phone touch BOOST)
    this.elBoostArc.setAttribute('stroke-dasharray', `${(bike.boost * 100).toFixed(1)} 100`);
    const boostReady = bike.boost > 0.15;
    this.elBoostBtn.classList.toggle('ready', boostReady);
    this.elBoostBtn.classList.toggle('active', bike.boosting);
    this.elTouchBoostBtn?.classList.toggle('ready', boostReady);
    this.elTouchBoostBtn?.classList.toggle('active', bike.boosting);

    // Lean gauge
    const leanDeg = Math.round(bike.getLeanDeg());
    this.elLeanNeedle.setAttribute('transform', `rotate(${(leanDeg * 1.15).toFixed(1)} 34 32)`);
    this.elLeanText.textContent = leanDeg === 0 ? '0°' : `${Math.abs(leanDeg)}° ${leanDeg > 0 ? 'R' : 'L'}`;
    this.elLeanText.style.color = Math.abs(leanDeg) > 46 ? '#ff6a58' : '#f4a34c';

    this.elFps.textContent = `${Math.round(fps)} FPS`;

    // Minimap
    this._drawMiniMap(bike, rivals, trafficCars, mode);
    if (this.mapOpen) this._drawFullMap(bike, rivals, mode);
  }

  _drawMiniMap(bike, rivals, trafficCars, mode) {
    const ctx = this.mapCtx;
    const w = this.mapCanvas.width;
    const h = this.mapCanvas.height;
    const cx = w / 2, cy = h * 0.62;
    const scale = 0.24; // pixels per meter ahead

    ctx.clearRect(0, 0, w, h);

    // Clip to circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    ctx.clip();

    const ref = bike.roadSample;
    const cosH = Math.cos(ref.heading);
    const sinH = Math.sin(ref.heading);

    const project = (wx, wz) => {
      const dx = wx - bike.worldX;
      const dz = wz - bike.worldZ;
      // Rotate into road-up frame
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      return [cx + lx * scale, cy + lz * scale];
    };

    // Draw upcoming road spline
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const sStart = Math.max(0, bike.s - 120);
    const sEnd = Math.min(this.route.length, bike.s + 520);
    let started = false;
    for (let s = sStart; s <= sEnd; s += 16) {
      const p = this.route.sample(s);
      const [sx, sy] = project(p.x, p.z);
      if (!started) { ctx.moveTo(sx, sy); started = true; }
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Rivals
    if (mode === 'race') {
      ctx.fillStyle = '#64a8ff';
      for (const r of rivals) {
        if (Math.abs(r.s - bike.s) > 600) continue;
        const [rx, ry] = project(r.worldX, r.worldZ);
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Traffic vehicles (red/white for oncoming vs amber for cruising)
    if (mode === 'traffic' && trafficCars) {
      for (const c of trafficCars) {
        if (!c.mesh.visible || Math.abs(c.s - bike.s) > 540) continue;
        const [tx, ty] = project(c.mesh.position.x, c.mesh.position.z);
        ctx.fillStyle = c.oncoming ? '#ff6454' : '#e8edf2';
        ctx.beginPath();
        ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player chevron
    ctx.fillStyle = '#f4a34c';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx + 6.5, cy + 7);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx - 6.5, cy + 7);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawFullMap(bike, rivals, mode) {
    const ctx = this.fullCtx;
    const w = this.fullCanvas.width;
    const h = this.fullCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const b = this.route.bounds;
    const pad = 22;
    const rw = Math.max(1, b.maxX - b.minX);
    const rh = Math.max(1, b.maxZ - b.minZ);
    const sc = Math.min((w - pad * 2) / rw, (h - pad * 2) / rh);
    const ox = (w - rw * sc) / 2 - b.minX * sc;
    const oy = (h - rh * sc) / 2 - b.minZ * sc;

    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < this.route.count; i += 6) {
      const px = this.route.px[i] * sc + ox;
      const py = this.route.pz[i] * sc + oy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Finish marker
    const end = this.route.sample(this.route.length);
    ctx.fillStyle = '#ff4e3b';
    ctx.beginPath();
    ctx.arc(end.x * sc + ox, end.z * sc + oy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Rivals
    if (mode === 'race') {
      ctx.fillStyle = '#64a8ff';
      for (const r of rivals) {
        ctx.beginPath();
        ctx.arc(r.worldX * sc + ox, r.worldZ * sc + oy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // You
    ctx.fillStyle = '#f4a34c';
    ctx.beginPath();
    ctx.arc(bike.worldX * sc + ox, bike.worldZ * sc + oy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // ==================== OVERLAYS ====================
  hideOverlay() {
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    this.overlay.className = '';
  }

  _vehicleCategory(b) {
    if (b.bodyStyle === 'corvette' || b.bodyStyle === 'mustang') return 'Muscle Car';
    if (b.bodyStyle === 'velocity') return 'Hover Bike';
    if (b.bodyStyle === 'dieselpunk') return 'Dieselpunk';
    if (b.bodyStyle === 'buggy') return 'Off-Road';
    if (b.bodyStyle === 'auto') return '3-Wheeler';
    if (b.bodyStyle === 'carriage') return 'Carriage';
    if (b.bodyStyle === 'sidecar') return 'Sidecar';
    if (b.bodyStyle === 'tractor') return 'Tractor';
    if (b.bodyStyle === 'trolley') return 'Trolley';
    if (b.bodyStyle === 'cycle') return 'Bicycle';
    if (b.bodyStyle === 'scooter') return 'Scooter';
    if (b.bodyStyle === 'cruiser') return 'Classic';
    if (b.bodyStyle === 'commuter') return 'Commuter';
    return 'Superbike';
  }

  showTitle(settings) {
    this.overlay.hidden = false;
    this.overlay.className = '';

    const active = BIKES.find((b) => b.id === settings.bikeId) || BIKES[0];
    const activeIdx = BIKES.findIndex((b) => b.id === active.id);
    const prevId = BIKES[(activeIdx - 1 + BIKES.length) % BIKES.length].id;
    const nextId = BIKES[(activeIdx + 1) % BIKES.length].id;

    const modeHtml = Object.entries(MODES)
      .map(
        ([k, v]) =>
          `<button class="modeBtn ${settings.mode === k ? 'active' : ''}" data-mode="${k}">${v.label}</button>`
      )
      .join('');

    this.overlay.innerHTML = `
      <a class="ghLink" href="https://github.com/IamJayPrakash/game---moto-007" target="_blank" rel="noopener noreferrer" aria-label="View game---moto-007 on GitHub" title="GitHub · IamJayPrakash/game---moto-007">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55 0-.27-.01-1.17-.02-2.13-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11.05 11.05 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/>
        </svg>
        <span>game---moto-007</span>
      </a>
      <div class="titleHead">
        <div class="brandWord">MOTO</div>
        <div class="brandSub">Sunset Pass · Garage</div>
        <p class="brandDesc">Carve a continuous 12 km sunset mountain pass from Mirror Lake to Starlight Point. Pick from ${BIKES.length} custom 007 rides, fire up real engine soundscapes, and drop in your own music — instant load, smooth FPS on any device.</p>
        <div class="pillRow topModes">${modeHtml}</div>
      </div>
      <div class="menuGrid showroomBar">
        <div class="vehicleSpotlight">
          <button class="navArrow" data-bike="${prevId}" aria-label="Previous vehicle" title="Previous · ←">‹</button>
          <div class="spotBody">
            <div class="spotTop">
              <i class="swatch" style="background:#${active.color.toString(16).padStart(6, '0')}"></i>
              <strong>${active.name}</strong>
              <span class="plateChip">007</span>
              <span class="catChip">${this._vehicleCategory(active)}</span>
              <span class="idxCount">${activeIdx + 1} / ${BIKES.length}</span>
            </div>
            <small>${active.engineLabel}</small>
            <div class="spotStats">
              <div class="statLine"><span>SPD</span><div class="statTrack"><i class="statFill" style="width:${active.statSpeed}%"></i></div></div>
              <div class="statLine"><span>ACC</span><div class="statTrack"><i class="statFill" style="width:${active.statAccel}%"></i></div></div>
              <div class="statLine"><span>GRIP</span><div class="statTrack"><i class="statFill" style="width:${active.statHandling}%"></i></div></div>
            </div>
          </div>
          <button class="navArrow" data-bike="${nextId}" aria-label="Next vehicle" title="Next · →">›</button>
          <button class="garageBtn" data-open-garage="1">All Vehicles</button>
        </div>
        <div class="ctaCol">
          <button class="actionBtn" data-play="1">Ride</button>
          <button class="secBtn" data-open-settings="1">Settings</button>
        </div>
      </div>
    `;

    this.overlay.querySelectorAll('[data-mode]').forEach((el) =>
      el.addEventListener('click', () => {
        this.cb.onSelectMode(el.getAttribute('data-mode'));
        this.showTitle(settings);
      })
    );
    this.overlay.querySelectorAll('[data-bike]').forEach((el) =>
      el.addEventListener('click', () => {
        this.cb.onSelectBike(Number(el.getAttribute('data-bike')));
        this.showTitle(settings);
      })
    );
    this.overlay.querySelector('[data-open-garage]')?.addEventListener('click', () => this.showVehiclePicker(settings));
    this.overlay.querySelector('[data-play]')?.addEventListener('click', () => this.cb.onPlay());
    this.overlay.querySelector('[data-open-settings]')?.addEventListener('click', () => this.showSettings(settings, 'title'));
  }

  showVehiclePicker(settings) {
    this.overlay.hidden = false;
    this.overlay.className = 'center';
    const cardsHtml = BIKES.map(
      (b) => `
      <button class="pickerCard ${settings.bikeId === b.id ? 'active' : ''}" data-pick="${b.id}">
        <div class="pcHead">
          <strong><i class="swatch" style="background:#${b.color.toString(16).padStart(6, '0')}"></i>${b.name}</strong>
          <span class="catChip">${this._vehicleCategory(b)}</span>
        </div>
        <small>${b.engineLabel}</small>
        <div class="statBars">
          <div class="statLine"><span>SPD</span><div class="statTrack"><i class="statFill" style="width:${b.statSpeed}%"></i></div></div>
          <div class="statLine"><span>ACC</span><div class="statTrack"><i class="statFill" style="width:${b.statAccel}%"></i></div></div>
          <div class="statLine"><span>GRIP</span><div class="statTrack"><i class="statFill" style="width:${b.statHandling}%"></i></div></div>
        </div>
      </button>`
    ).join('');

    this.overlay.innerHTML = `
      <div class="modalCard garageModal">
        <div class="gmHead">
          <div>
            <h2>Select Vehicle</h2>
            <p class="modalSub">All ${BIKES.length} rides · Custom 007 plates &amp; unique sounds</p>
          </div>
          <button class="secBtn" data-close-garage="1">Done</button>
        </div>
        <div class="pickerGrid">${cardsHtml}</div>
      </div>
    `;

    this.overlay.querySelectorAll('[data-pick]').forEach((el) =>
      el.addEventListener('click', () => {
        this.cb.onSelectBike(Number(el.getAttribute('data-pick')));
        this.showTitle(settings);
      })
    );
    this.overlay.querySelector('[data-close-garage]')?.addEventListener('click', () => this.showTitle(settings));
  }

  showPause(settings) {
    this.overlay.hidden = false;
    this.overlay.className = 'center';
    this.overlay.innerHTML = `
      <div class="modalCard">
        <h2>Paused</h2>
        <p class="modalSub">Sunset Pass · ${MODES[settings.mode].label}</p>
        <div class="modalActions" style="justify-content:flex-start;">
          <button class="actionBtn" style="padding:10px 26px;font-size:14px;" data-resume="1">Resume</button>
          <button class="secBtn" data-restart="1">Restart</button>
          <button class="secBtn" data-settings="1">Settings</button>
          <button class="secBtn" data-home="1">Garage</button>
        </div>
      </div>
    `;
    this.overlay.querySelector('[data-resume]')?.addEventListener('click', () => this.cb.onResume());
    this.overlay.querySelector('[data-restart]')?.addEventListener('click', () => this.cb.onRestart());
    this.overlay.querySelector('[data-settings]')?.addEventListener('click', () => this.showSettings(settings, 'pause'));
    this.overlay.querySelector('[data-home]')?.addEventListener('click', () => this.cb.onHome());
  }

  showSettings(settings, backTo = 'title') {
    this.overlay.hidden = false;
    this.overlay.className = 'center';
    const skyOpts = Object.entries(SKY_PRESETS)
      .map(([k, v]) => `<option value="${k}" ${settings.sky === k ? 'selected' : ''}>${v.label}</option>`)
      .join('');
    const qOpts = Object.entries(QUALITY_PRESETS)
      .map(([k, v]) => `<option value="${k}" ${settings.quality === k ? 'selected' : ''}>${v.label}</option>`)
      .join('');

    this.overlay.innerHTML = `
      <div class="modalCard">
        <h2>Settings</h2>
        <p class="modalSub">Auto-fit by default — unlock High/Ultra graphics &amp; high refresh rates anytime.</p>
        <div class="settingRow"><span>Graphics Preset</span><select data-s="quality">${qOpts}</select></div>
        <div class="settingRow"><span>Auto-Scale Resolution</span><select data-s="adaptiveDpr">
          <option value="true" ${settings.adaptiveDpr !== false ? 'selected' : ''}>On (Auto-Fit FPS)</option>
          <option value="false" ${settings.adaptiveDpr === false ? 'selected' : ''}>Off (Lock Sharpness)</option>
        </select></div>
        <div class="settingRow"><span>Frame Limit</span><select data-s="fpsLimit">
          <option value="0" ${settings.fpsLimit === 0 ? 'selected' : ''}>Auto (Display Rate)</option>
          <option value="30" ${settings.fpsLimit === 30 ? 'selected' : ''}>30 FPS (Battery)</option>
          <option value="60" ${settings.fpsLimit === 60 ? 'selected' : ''}>60 FPS</option>
          <option value="90" ${settings.fpsLimit === 90 ? 'selected' : ''}>90 FPS</option>
          <option value="120" ${settings.fpsLimit === 120 ? 'selected' : ''}>120 FPS</option>
          <option value="144" ${settings.fpsLimit === 144 ? 'selected' : ''}>144 FPS</option>
          <option value="165" ${settings.fpsLimit === 165 ? 'selected' : ''}>165 FPS</option>
          <option value="240" ${settings.fpsLimit === 240 ? 'selected' : ''}>240 FPS</option>
        </select></div>
        <div class="settingRow"><span>Time of Day</span><select data-s="sky">${skyOpts}</select></div>
        <div class="settingRow"><span>Weather</span><select data-s="weather">
          <option value="clear" ${settings.weather !== 'rain' ? 'selected' : ''}>Clear</option>
          <option value="rain" ${settings.weather === 'rain' ? 'selected' : ''}>Rain (Wet Road)</option>
        </select></div>
        <div class="settingRow"><span>Bloom &amp; Color Grade</span><select data-s="postFx">
          <option value="auto" ${settings.postFx !== 'on' && settings.postFx !== 'off' ? 'selected' : ''}>Auto (High / Ultra)</option>
          <option value="on" ${settings.postFx === 'on' ? 'selected' : ''}>On</option>
          <option value="off" ${settings.postFx === 'off' ? 'selected' : ''}>Off (Fastest)</option>
        </select></div>
        <div class="settingRow"><span>Speed Units</span><select data-s="units">
          <option value="kmh" ${settings.units === 'kmh' ? 'selected' : ''}>KM/H</option>
          <option value="mph" ${settings.units === 'mph' ? 'selected' : ''}>MPH</option>
        </select></div>
        <div class="settingRow"><span>Gearbox</span><select data-s="transmission">
          <option value="auto" ${settings.transmission === 'auto' ? 'selected' : ''}>Automatic</option>
          <option value="manual" ${settings.transmission === 'manual' ? 'selected' : ''}>Manual (Q / E)</option>
        </select></div>
        <div class="settingRow"><span>Touch Controls</span><select data-s="touchMode">
          <option value="auto" ${settings.touchMode === 'auto' ? 'selected' : ''}>Auto</option>
          <option value="on" ${settings.touchMode === 'on' ? 'selected' : ''}>Always On</option>
          <option value="off" ${settings.touchMode === 'off' ? 'selected' : ''}>Off</option>
        </select></div>
        <div class="settingRow"><span>Bike / SFX Volume</span><input type="range" min="0" max="100" value="${Math.round((settings.sfxVolume ?? 0.78) * 100)}" data-vol="sfxVolume" style="width:140px;accent-color:#f4a34c;" /></div>
        <div class="settingRow"><span>Music / FM Volume</span><input type="range" min="0" max="100" value="${Math.round((settings.musicVolume ?? 0.50) * 100)}" data-vol="musicVolume" style="width:140px;accent-color:#f4a34c;" /></div>
        <div class="modalActions">
          <button class="actionBtn" style="padding:10px 26px;font-size:14px;" data-back="1">Done</button>
        </div>
      </div>
    `;

    this.overlay.querySelectorAll('[data-s]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const k = sel.getAttribute('data-s');
        const v = k === 'fpsLimit' ? Number(sel.value) : k === 'adaptiveDpr' ? sel.value === 'true' : sel.value;
        this.cb.onSettingChange(k, v);
      });
    });
    this.overlay.querySelectorAll('[data-vol]').forEach((rng) => {
      rng.addEventListener('input', () => {
        this.cb.onSettingChange(rng.getAttribute('data-vol'), Number(rng.value) / 100);
      });
    });
    this.overlay.querySelector('[data-back]')?.addEventListener('click', () => {
      if (backTo === 'pause') this.showPause(settings);
      else this.showTitle(settings);
    });
  }

  showFinish({ mode, time, rank, isNewBest, topSpeedKmh, units, standings = [] }) {
    this.overlay.hidden = false;
    this.overlay.className = 'center';
    if (this.elTurnWarn) this.elTurnWarn.hidden = true;
    const spd = Math.round(units === 'mph' ? topSpeedKmh * 0.621371 : topSpeedKmh);
    const title = mode === 'race' ? (rank === 1 ? 'Victory!' : `Finished P${rank}`) : 'Starlight Point';
    const standingsHtml = mode === 'race' && standings.length
      ? `<div class="standingsList">${standings
          .map((row, idx) => {
            const gapLabel = row.gapText;
            return `<div class="stRow ${row.isYou ? 'you' : ''}"><span class="pos">P${idx + 1}</span><span class="name">${row.name}</span><span class="gap">${gapLabel}</span></div>`;
          })
          .join('')}</div>`
      : '';
    this.overlay.innerHTML = `
      <div class="modalCard">
        <h2>${title}</h2>
        <p class="modalSub">${isNewBest ? 'New personal best recorded!' : 'Coast reached — 12.0 km completed.'}</p>
        <div class="resultGrid">
          <div class="resultStat"><span>Time</span><strong>${formatTime(time)}</strong></div>
          <div class="resultStat"><span>${mode === 'race' ? 'Place' : 'Mode'}</span><strong>${mode === 'race' ? `${rank} / 6` : MODES[mode].label}</strong></div>
          <div class="resultStat"><span>Top ${units.toUpperCase()}</span><strong>${spd}</strong></div>
        </div>
        ${standingsHtml}
        <div class="modalActions">
          <button class="secBtn" data-home="1">Garage</button>
          <button class="actionBtn" style="padding:10px 26px;font-size:14px;" data-restart="1">Ride Again</button>
        </div>
      </div>
    `;
    this.overlay.querySelector('[data-home]')?.addEventListener('click', () => this.cb.onHome());
    this.overlay.querySelector('[data-restart]')?.addEventListener('click', () => this.cb.onRestart());
  }
}
