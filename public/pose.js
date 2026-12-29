// Real-time Pose Form Check & Biomechanics Engine for Akhada
// Covers 32 Gym, Home & Sports exercises with smooth kinematics, accurate per-exercise
// rep counting (flexion, abduction/overhead, and isometric hold), and live angle callouts.

export const EXERCISES = {
  gym: [
    { id: 'Squats', label: 'Barbell Squats', repMetric: 'knee', downAngle: 108, upAngle: 155, invertRep: false, simType: 'squat', model3d: '11c53f93e3624519afb193ab34e35d01', cue: 'Break parallel smoothly, knees out, chest tall.' },
    { id: 'Goblet Squats', label: 'Goblet Squats', repMetric: 'knee', downAngle: 106, upAngle: 155, invertRep: false, simType: 'squat', model3d: 'c476464294ed4a67bafb27ca7fc114a1', cue: 'Keep elbows tucked and torso upright.' },
    { id: 'Deadlift', label: 'Romanian Deadlift', repMetric: 'hip', downAngle: 120, upAngle: 158, invertRep: false, simType: 'deadlift', model3d: '7e7b621f4d4b44cfb0c638c259cc9682', cue: 'Hinge hips back with a neutral spine.' },
    { id: 'Bicep Curls', label: 'Dumbbell Bicep Curls', repMetric: 'elbow', downAngle: 82, upAngle: 148, invertRep: false, simType: 'curl', model3d: '560ecdb559a34107a554c6d9aff8d65a', cue: 'Pin elbows to ribs — zero back swing.' },
    { id: 'Hammer Curls', label: 'Hammer Curls', repMetric: 'elbow', downAngle: 82, upAngle: 148, invertRep: false, simType: 'curl', model3d: '5cfadaec9d7a45e9abaa995c307f6f5e', cue: 'Control the lowering phase (2s down).' },
    { id: 'Shoulder Press', label: 'Overhead Press', repMetric: 'elbow', downAngle: 100, upAngle: 152, invertRep: true, simType: 'overhead_press', model3d: 'a8f1b79b98304703bb9bf3d16d600b3e', cue: 'Press straight up without overarching back.' },
    { id: 'Lateral Raises', label: 'Lateral Raises', repMetric: 'shoulder', downAngle: 32, upAngle: 72, invertRep: true, simType: 'lateral_raise', model3d: '5211a76ee22f46628175e6851ce0993e', cue: 'Lift to shoulder height with soft elbows.' },
    { id: 'Bench Press', label: 'Bench Press', repMetric: 'elbow', downAngle: 95, upAngle: 150, invertRep: true, simType: 'bench_press', model3d: '4f340552dd9b4f428ef51a64888fd13e', cue: 'Control bar to chest; avoid elbow flare.' },
    { id: 'Lat Pulldown', label: 'Lat Pulldown', repMetric: 'elbow', downAngle: 98, upAngle: 148, invertRep: false, simType: 'pulldown', model3d: '164f19da64494642be5b4a203c1b1468', cue: 'Drive elbows down to ribs, squeeze lats.' },
    { id: 'Cable Row', label: 'Seated Cable Row', repMetric: 'elbow', downAngle: 98, upAngle: 148, invertRep: false, simType: 'row', model3d: '201736c5f3974529a1c4fdc5e6bb6074', cue: 'Keep chest proud; pull handles to lower ribs.' },
    { id: 'Tricep Pushdown', label: 'Tricep Pushdown', repMetric: 'elbow', downAngle: 95, upAngle: 152, invertRep: true, simType: 'tricep_pushdown', model3d: '4ad529fe1de94359b3025b422333e7e5', cue: 'Lock elbows at sides and extend fully.' },
    { id: 'Walking Lunges', label: 'Walking Lunges', repMetric: 'knee', downAngle: 120, upAngle: 152, invertRep: false, simType: 'lunge', model3d: '49ab42b9ee0c4e4fbd0407fb48b0a4d4', cue: 'Keep front shin steady and torso tall.' }
  ],
  home: [
    { id: 'Bodyweight Squats', label: 'Bodyweight Squats', repMetric: 'knee', downAngle: 108, upAngle: 155, invertRep: false, simType: 'squat', model3d: '5c8ef4c9f6eb4a40a29ce20f05e9bb31', cue: 'Weight in mid-foot, knees track over toes.' },
    { id: 'Push-ups', label: 'Push-ups', repMetric: 'elbow', downAngle: 105, upAngle: 148, invertRep: false, simType: 'pushup', model3d: 'dec9cdfb7daa4361bd58daf1627daa10', cue: 'Keep body in one straight line — no hip sag.' },
    { id: 'Incline Push-ups', label: 'Incline Push-ups', repMetric: 'elbow', downAngle: 108, upAngle: 150, invertRep: false, simType: 'incline_pushup', model3d: 'cce214e53367448fa72dea2e562923de', cue: 'Brace core and lower chest steadily.' },
    { id: 'Reverse Lunges', label: 'Reverse Lunges', repMetric: 'knee', downAngle: 120, upAngle: 152, invertRep: false, simType: 'lunge', model3d: '9f0d470bfc504948a46cbd18d430f3ce', cue: 'Step back gently and drop rear knee softly.' },
    { id: 'Glute Bridges', label: 'Glute Bridges', repMetric: 'hip', downAngle: 142, upAngle: 162, invertRep: true, simType: 'glute_bridge', model3d: 'fd32904c975e423ba671fdbf58d99fe3', cue: 'Squeeze glutes at top without overarching.' },
    { id: 'Pike Press', label: 'Pike Press', repMetric: 'elbow', downAngle: 102, upAngle: 150, invertRep: true, simType: 'pike_press', model3d: '40461cd5285c47f5b1441c8d6c17fc33', cue: 'Lower head gently in front of hands.' },
    { id: 'Plank', label: 'Core Plank Hold', repMetric: 'hold', downAngle: 0, upAngle: 0, invertRep: false, simType: 'plank', model3d: '1643f24070c34e6ca82b59a5145b949a', cue: 'Squeeze glutes and core; hold hips straight.' },
    { id: 'Jumping Jacks', label: 'Jumping Jacks', repMetric: 'shoulder', downAngle: 35, upAngle: 112, invertRep: true, simType: 'jumping_jack', model3d: '8207a425a0444935b6109ff38fa38d2b', cue: 'Land softly on balls of feet.' },
    { id: 'Mountain Climbers', label: 'Mountain Climbers', repMetric: 'knee', downAngle: 108, upAngle: 145, invertRep: false, simType: 'mountain_climber', model3d: '08e043e724034a7db378abb7d0e0fc0d', cue: 'Keep shoulders over wrists and hips steady.' },
    { id: 'Chair Tricep Dips', label: 'Chair Tricep Dips', repMetric: 'elbow', downAngle: 108, upAngle: 145, invertRep: false, simType: 'dip', model3d: '10bfcd1fdc7845a1b8e90d0ed6c23879', cue: 'Keep back close to edge; elbows point back.' }
  ],
  sports: [
    { id: 'Jump Squats', label: 'Jump Squats', sport: 'Basketball · Volleyball', repMetric: 'knee', downAngle: 108, upAngle: 155, invertRep: false, simType: 'squat', model3d: '5c8ef4c9f6eb4a40a29ce20f05e9bb31', cue: 'Explode up, land soft with knees tracking over toes.' },
    { id: 'Lateral Lunges', label: 'Lateral Lunges', sport: 'Kabaddi · Football', repMetric: 'knee', downAngle: 120, upAngle: 152, invertRep: false, simType: 'lunge', model3d: '9f0d470bfc504948a46cbd18d430f3ce', cue: 'Sit back into the hip; keep the trailing leg straight.' },
    { id: 'Kettlebell Swings', label: 'Kettlebell Swings', sport: 'Cricket · Wrestling', repMetric: 'hip', downAngle: 120, upAngle: 158, invertRep: false, simType: 'deadlift', model3d: '0d7a2e80f72b47658f0594af21d1c4ca', cue: 'Snap the hips — arms just guide the bell.' },
    { id: 'Single-Leg RDL', label: 'Single-Leg RDL', sport: 'Football · Athletics', repMetric: 'hip', downAngle: 120, upAngle: 158, invertRep: false, simType: 'deadlift', model3d: '7e7b621f4d4b44cfb0c638c259cc9682', cue: 'Hips square, slow hinge, balance through mid-foot.' },
    { id: 'Med Ball Slams', label: 'Medicine Ball Slams', sport: 'Boxing · Kabaddi', repMetric: 'elbow', downAngle: 100, upAngle: 152, invertRep: true, simType: 'overhead_press', model3d: '0d4e687bdbb24b5888ccfb72d296fa76', cue: 'Reach tall, brace core, slam through the hips.' },
    { id: 'Cricket Shoulder Raises', label: 'Bowler Shoulder Raises', sport: 'Cricket · Badminton', repMetric: 'shoulder', downAngle: 32, upAngle: 72, invertRep: true, simType: 'lateral_raise', model3d: '5211a76ee22f46628175e6851ce0993e', cue: 'Controlled raise to shoulder height — protect the rotator cuff.' },
    { id: 'Burpee Push-ups', label: 'Burpee Push-ups', sport: 'Football · Hockey', repMetric: 'elbow', downAngle: 105, upAngle: 148, invertRep: false, simType: 'pushup', model3d: '7b5abc01fd804bc7b53da6259234eaf6', cue: 'Chest to floor in one rigid line, then drive up fast.' },
    { id: 'Plank Shoulder Taps', label: 'Plank Shoulder Taps', sport: 'Wrestling · Tennis', repMetric: 'hold', downAngle: 0, upAngle: 0, invertRep: false, simType: 'plank', model3d: '1076a704673b4386966215962132cc51', cue: 'Feet wide, hips still — no rocking side to side.' },
    { id: 'Star Jumps', label: 'Star Jumps', sport: 'Badminton · Athletics', repMetric: 'shoulder', downAngle: 35, upAngle: 112, invertRep: true, simType: 'jumping_jack', model3d: '8207a425a0444935b6109ff38fa38d2b', cue: 'Fully extend arms and legs, land quietly.' },
    { id: 'Sprint Climbers', label: 'Sprint Mountain Climbers', sport: 'Football · Kabaddi', repMetric: 'knee', downAngle: 108, upAngle: 145, invertRep: false, simType: 'mountain_climber', model3d: '08e043e724034a7db378abb7d0e0fc0d', cue: 'Drive knees fast, shoulders stacked over wrists.' }
  ]
};

export function getSketchfabEmbedUrl(uid) {
  return `https://sketchfab.com/models/${uid}/embed?autostart=1&ui_theme=dark&ui_infos=0&ui_watermark_link=0&ui_watermark=0&ui_hint=0&ui_stop=0`;
}

const ALL_EXERCISES = [...EXERCISES.gym, ...EXERCISES.home, ...EXERCISES.sports];

export function getExerciseConfig(id) {
  return ALL_EXERCISES.find((e) => e.id === id) || EXERCISES.gym[0];
}

export function calcAngle(a, b, c) {
  if (!a || !b || !c) return 0;
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180) / Math.PI);
  if (angle > 180) angle = 360 - angle;
  return Math.round(angle);
}

function drawCapsule3D(ctx, p1, p2, r1, r2, accent, isFront = true) {
  if (!p1 || !p2) return;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const nx = -dy / len;
  const ny = dx / len;

  const grad = ctx.createLinearGradient(
    p1.x - nx * r1, p1.y - ny * r1,
    p1.x + nx * r1, p1.y + ny * r1
  );
  if (isFront) {
    grad.addColorStop(0, '#10151f');
    grad.addColorStop(0.32, '#2d3748');
    grad.addColorStop(0.55, '#475569');
    grad.addColorStop(0.82, '#1f2937');
    grad.addColorStop(1, '#0b0f17');
  } else {
    grad.addColorStop(0, '#0b0f17');
    grad.addColorStop(0.45, '#1e2633');
    grad.addColorStop(1, '#090c12');
  }

  ctx.beginPath();
  ctx.moveTo(p1.x + nx * r1, p1.y + ny * r1);
  ctx.lineTo(p2.x + nx * r2, p2.y + ny * r2);
  const ang = Math.atan2(dy, dx);
  ctx.arc(p2.x, p2.y, r2, ang + Math.PI / 2, ang - Math.PI / 2, true);
  ctx.lineTo(p1.x - nx * r1, p1.y - ny * r1);
  ctx.arc(p1.x, p1.y, r1, ang - Math.PI / 2, ang + Math.PI / 2, true);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = isFront ? accent : 'rgba(148,163,184,0.35)';
  ctx.globalAlpha = isFront ? 0.55 : 0.35;
  ctx.lineWidth = isFront ? 1.8 : 1.1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (isFront) {
    ctx.beginPath();
    ctx.moveTo(p1.x - nx * r1 * 0.28, p1.y - ny * r1 * 0.28);
    ctx.lineTo(p2.x - nx * r2 * 0.28, p2.y - ny * r2 * 0.28);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1.2, (r1 + r2) * 0.12);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawJointSphere3D(ctx, p, radius, color, isHighlighted = false) {
  if (!p) return;
  if (isHighlighted) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 2.15, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(
    p.x - radius * 0.35, p.y - radius * 0.35, radius * 0.1,
    p.x, p.y, radius
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, '#0f172a');

  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = isHighlighted ? 2.2 : 1.4;
  ctx.strokeStyle = isHighlighted ? '#ffffff' : 'rgba(255,255,255,0.45)';
  ctx.stroke();
}

export function drawSkeleton(ctx, landmarks, width, height, color = '#c8ff3e', activeLabel = '', anchorMetric = '') {
  ctx.save();
  const pt = (idx) => (landmarks[idx] ? { x: landmarks[idx].x * width, y: landmarks[idx].y * height } : null);
  const scale = Math.max(0.75, Math.min(1.35, width / 640));

  const ls = pt(11), rs = pt(12);
  const le = pt(13), re = pt(14);
  const lw = pt(15), rw = pt(16);
  const lh = pt(23), rh = pt(24);
  const lk = pt(25), rk = pt(26);
  const la = pt(27), ra = pt(28);
  const head = pt(0) || (ls && rs ? { x: (ls.x + rs.x) / 2, y: Math.min(ls.y, rs.y) - 42 * scale } : null);

  // Subtle dynamic 3D floor shadow beneath ankles
  if (la || ra) {
    const sx = la && ra ? (la.x + ra.x) / 2 : (la || ra).x;
    const sy = Math.max(la?.y || 0, ra?.y || 0) + 10 * scale;
    const spread = la && ra ? Math.max(48 * scale, Math.abs(la.x - ra.x) * 0.95) : 56 * scale;
    const sh = ctx.createRadialGradient(sx, sy, 4, sx, sy, spread);
    sh.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    sh.addColorStop(0.6, 'rgba(0, 0, 0, 0.2)');
    sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1.15, 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, spread, 0, Math.PI * 2);
    ctx.fillStyle = sh;
    ctx.fill();
    ctx.restore();
  }

  // Back limbs (right side shaded deeper for 3D depth)
  drawCapsule3D(ctx, rs, re, 13 * scale, 10 * scale, color, false);
  drawCapsule3D(ctx, re, rw, 10 * scale, 7.5 * scale, color, false);
  drawCapsule3D(ctx, rh, rk, 19 * scale, 13.5 * scale, color, false);
  drawCapsule3D(ctx, rk, ra, 13 * scale, 9 * scale, color, false);

  // 3D Sculpted Torso / Pelvis Armor Shell
  if (ls && rs && lh && rh) {
    const minX = Math.min(ls.x, rs.x, lh.x, rh.x);
    const maxX = Math.max(ls.x, rs.x, lh.x, rh.x);
    const pad = 16 * scale;
    const tg = ctx.createLinearGradient(minX - pad, 0, maxX + pad, 0);
    tg.addColorStop(0, '#0f172a');
    tg.addColorStop(0.28, '#283448');
    tg.addColorStop(0.52, '#4b5a73');
    tg.addColorStop(0.78, '#1e293b');
    tg.addColorStop(1, '#090d16');

    const sMid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
    const hMid = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
    const isNarrow = Math.abs(ls.x - rs.x) < 28 * scale;

    ctx.beginPath();
    if (isNarrow) {
      const dx = sMid.x - hMid.x;
      const dy = sMid.y - hMid.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const chestW = 22 * scale;
      const waistW = 16 * scale;
      ctx.moveTo(sMid.x + nx * chestW, sMid.y + ny * chestW);
      ctx.lineTo(hMid.x + nx * waistW, hMid.y + ny * waistW);
      ctx.lineTo(hMid.x - nx * waistW, hMid.y - ny * waistW);
      ctx.lineTo(sMid.x - nx * chestW, sMid.y - ny * chestW);
    } else {
      ctx.moveTo(ls.x - 10 * scale, ls.y - 6 * scale);
      ctx.lineTo(rs.x + 10 * scale, rs.y - 6 * scale);
      ctx.lineTo(rh.x + 6 * scale, rh.y + 8 * scale);
      ctx.lineTo(lh.x - 6 * scale, lh.y + 8 * scale);
    }
    ctx.closePath();
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.72;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    ctx.moveTo(sMid.x, sMid.y);
    ctx.lineTo(hMid.x, hMid.y);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Front limbs (left side brighter with specular highlight)
  drawCapsule3D(ctx, lh, lk, 20 * scale, 14 * scale, color, true);
  drawCapsule3D(ctx, lk, la, 13.5 * scale, 9 * scale, color, true);
  drawCapsule3D(ctx, ls, le, 14 * scale, 10.5 * scale, color, true);
  drawCapsule3D(ctx, le, lw, 10.5 * scale, 7.8 * scale, color, true);

  // 3D Neck & Shaded Anatomical Head with Athletic Visor
  if (head) {
    if (ls && rs) {
      drawCapsule3D(ctx, { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }, head, 8.5 * scale, 7 * scale, color, true);
    }
    const hr = Math.max(17, width * 0.032);
    const hg = ctx.createRadialGradient(head.x - hr * 0.32, head.y - hr * 0.35, hr * 0.12, head.x, head.y, hr);
    hg.addColorStop(0, '#64748b');
    hg.addColorStop(0.5, '#1e293b');
    hg.addColorStop(1, '#090d14');

    ctx.beginPath();
    ctx.arc(head.x, head.y, hr, 0, Math.PI * 2);
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = color;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect
      ? ctx.roundRect(head.x - hr * 0.62, head.y - hr * 0.2, hr * 1.24, hr * 0.32, hr * 0.16)
      : ctx.rect(head.x - hr * 0.62, head.y - hr * 0.2, hr * 1.24, hr * 0.32);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Anchor label directly to the exact measured joint (fixes knee/shoulder mismatch!)
  let metric = (anchorMetric || '').toLowerCase();
  if (!metric && activeLabel) {
    const firstWord = activeLabel.trim().toLowerCase().split(/\s+/)[0];
    if (['knee', 'hip', 'elbow', 'shoulder', 'hold'].includes(firstWord)) metric = firstWord;
  }
  const anchorMap = {
    knee: { p: lk || rk, idx: lk ? 25 : 26 },
    hip: { p: lh || rh, idx: lh ? 23 : 24 },
    hold: { p: lh || rh, idx: lh ? 23 : 24 },
    elbow: { p: le || re, idx: le ? 13 : 14 },
    shoulder: { p: ls || rs, idx: ls ? 11 : 12 }
  };
  const activeAnchor = anchorMap[metric] || { p: ls || rs, idx: ls ? 11 : 12 };

  // 3D glowing joint spheres
  for (const idx of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    const p = pt(idx);
    if (!p) continue;
    const isHi = idx === activeAnchor.idx;
    drawJointSphere3D(ctx, p, (isHi ? 8.8 : 6.2) * scale, isHi ? color : '#38bdf8', isHi);
  }

  // Leader-line + frosted callout pill anchored at the EXACT measured joint
  if (activeLabel && activeAnchor.p) {
    const jp = activeAnchor.p;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    const tw = ctx.measureText(activeLabel).width;
    const pillW = tw + 18;
    const pillH = 26;
    const preferRight = jp.x < width * 0.62;
    const bx = preferRight
      ? Math.min(width - pillW - 10, jp.x + 28)
      : Math.max(10, jp.x - pillW - 28);
    const by = Math.min(height - pillH - 10, Math.max(52, jp.y - pillH / 2));

    ctx.beginPath();
    ctx.moveTo(jp.x, jp.y);
    ctx.lineTo(preferRight ? bx : bx + pillW, by + pillH / 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = 'rgba(10, 14, 22, 0.92)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx, by, pillW, pillH, 999) : ctx.rect(bx, by, pillW, pillH);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();

    ctx.fillStyle = color === '#ef4444' ? '#fca5a5' : color;
    ctx.fillText(activeLabel, bx + 9, by + 17);
  }

  ctx.restore();
}

export function evaluateLandmarks(landmarks, exerciseId) {
  const cfg = getExerciseConfig(exerciseId);
  if (!Array.isArray(landmarks) || landmarks.length < 29) {
    return {
      repMetric: cfg.repMetric,
      primaryAngle: 0,
      angles: { shoulder: 0, elbow: 0, hip: 0, knee: 0, torsoTilt: 0 },
      coords: { shoulder: '—', elbow: '—', hip: '—', knee: '—', ankle: '—' },
      issues: []
    };
  }
  const ls = landmarks[11], rs = landmarks[12];
  const le = landmarks[13], re = landmarks[14];
  const lw = landmarks[15], rw = landmarks[16];
  const lh = landmarks[23], rh = landmarks[24];
  const lk = landmarks[25], rk = landmarks[26];
  const la = landmarks[27], ra = landmarks[28];
  if (!ls || !rs || !le || !re || !lw || !rw || !lh || !rh || !lk || !rk || !la || !ra) {
    return {
      repMetric: cfg.repMetric,
      primaryAngle: 0,
      angles: { shoulder: 0, elbow: 0, hip: 0, knee: 0, torsoTilt: 0 },
      coords: { shoulder: '—', elbow: '—', hip: '—', knee: '—', ankle: '—' },
      issues: []
    };
  }

  const elbowAngle = Math.round((calcAngle(ls, le, lw) + calcAngle(rs, re, rw)) / 2);
  const hipAngle = Math.round((calcAngle(ls, lh, lk) + calcAngle(rs, rh, rk)) / 2);
  const leftKnee = calcAngle(lh, lk, la);
  const rightKnee = calcAngle(rh, rk, ra);
  const kneeAngle = cfg.simType === 'mountain_climber'
    ? Math.min(leftKnee, rightKnee)
    : Math.round((leftKnee + rightKnee) / 2);
  const shoulderAngle = Math.round((calcAngle(lh, ls, le) + calcAngle(rh, rs, re)) / 2);

  const midShoulder = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  const midHip = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const torsoTilt = Math.round(Math.abs((Math.atan2(midShoulder.x - midHip.x, midHip.y - midShoulder.y) * 180) / Math.PI));

  const issues = [];
  const t = cfg.simType;
  if (t === 'squat') {
    if (torsoTilt > 42) issues.push('Torso leaning too far forward (lower back strain)');
    if (Math.abs(lk.x - rk.x) < Math.abs(la.x - ra.x) * 0.72) issues.push('Knees caving inward — drive knees out');
  } else if (t === 'deadlift') {
    if (hipAngle < 78) issues.push('Hinging past neutral spine — stop at mid-shin');
  } else if (t === 'curl') {
    if (shoulderAngle > 46) issues.push('Elbows drifting forward — keep pinned to ribs');
    if (torsoTilt > 20) issues.push('Swinging torso for momentum (lower back risk)');
  } else if (t === 'overhead_press' || t === 'pike_press') {
    if (t === 'overhead_press' && torsoTilt > 20) issues.push('Overarching lower back during press');
  } else if (t === 'lateral_raise') {
    if (shoulderAngle > 105) issues.push('Raising above shoulder height — stop at 90°');
  } else if (t === 'pushup' || t === 'incline_pushup' || t === 'plank') {
    if (hipAngle < 148) issues.push('Hips sagging or piking — squeeze core & glutes');
  } else if (t === 'bench_press') {
    if (elbowAngle < 55) issues.push('Dropping bar too low — shoulder joint stress');
    if (Math.abs(le.y - ls.y) < 0.01 && elbowAngle < 85) issues.push('Flaring elbows high — tuck slightly toward ribs');
  } else if (t === 'pulldown') {
    if (torsoTilt > 28) issues.push('Leaning too far back — control the pull with lats');
  } else if (t === 'row') {
    if (torsoTilt > 58) issues.push('Rounding torso — brace core and keep back flat');
  } else if (t === 'tricep_pushdown') {
    if (shoulderAngle > 42) issues.push('Elbows drifting forward — pin upper arms to sides');
  } else if (t === 'glute_bridge') {
    if (hipAngle > 175 && torsoTilt > 28) issues.push('Overarching lower back at top');
  } else if (t === 'jumping_jack') {
    if (elbowAngle < 120 && shoulderAngle > 110) issues.push('Keep arms long through the top of the jack');
  } else if (t === 'mountain_climber') {
    if (hipAngle < 138) issues.push('Hips piking high — keep plank line steady');
  } else if (t === 'lunge') {
    if (torsoTilt > 28) issues.push('Chest leaning forward — keep torso upright');
  } else if (t === 'dip') {
    if (elbowAngle < 68) issues.push('Dropping too deep — shoulder impingement risk');
  }

  const angles = { shoulder: shoulderAngle, elbow: elbowAngle, hip: hipAngle, knee: kneeAngle, torsoTilt };
  const primaryAngle = cfg.repMetric === 'hold' ? hipAngle : (angles[cfg.repMetric] ?? kneeAngle);

  return {
    repMetric: cfg.repMetric,
    primaryAngle,
    angles,
    coords: {
      shoulder: `${ls.x.toFixed(2)}, ${ls.y.toFixed(2)}`,
      elbow: `${le.x.toFixed(2)}, ${le.y.toFixed(2)}`,
      hip: `${lh.x.toFixed(2)}, ${lh.y.toFixed(2)}`,
      knee: `${lk.x.toFixed(2)}, ${lk.y.toFixed(2)}`,
      ankle: `${la.x.toFixed(2)}, ${la.y.toFixed(2)}`
    },
    issues
  };
}

function makeSidePair(x, y, offset = 0.012) {
  return [{ x: x - offset, y }, { x: x + offset, y }];
}

function lerp(a, b, p) {
  return a + (b - a) * p;
}

// Smooth anatomically grounded kinematics for ALL 32 exercises (zero sudden snapping!)
export function buildSimulatedFrame(t, exerciseId) {
  const cfg = getExerciseConfig(exerciseId);
  const p = 0.5 - 0.5 * Math.cos(t * 2.1); // smooth 0 -> 1 -> 0 rep cycle
  const pAlt = 0.5 - 0.5 * Math.cos(t * 2.2);
  const lm = [];

  const setFront = (headY, shX, shY, elX, elY, wrX, wrY, hpX, hpY, knX, knY, anX, anY) => {
    lm[0] = { x: 0.5, y: headY };
    lm[11] = { x: 0.5 - shX, y: shY }; lm[12] = { x: 0.5 + shX, y: shY };
    lm[13] = { x: 0.5 - elX, y: elY }; lm[14] = { x: 0.5 + elX, y: elY };
    lm[15] = { x: 0.5 - wrX, y: wrY }; lm[16] = { x: 0.5 + wrX, y: wrY };
    lm[23] = { x: 0.5 - hpX, y: hpY }; lm[24] = { x: 0.5 + hpX, y: hpY };
    lm[25] = { x: 0.5 - knX, y: knY }; lm[26] = { x: 0.5 + knX, y: knY };
    lm[27] = { x: 0.5 - anX, y: anY }; lm[28] = { x: 0.5 + anX, y: anY };
  };

  const setSide = (head, sh, el, wr, hp, kn, an, off = 0.012) => {
    lm[0] = head;
    [lm[11], lm[12]] = makeSidePair(sh.x, sh.y, off);
    [lm[13], lm[14]] = makeSidePair(el.x, el.y, off);
    [lm[15], lm[16]] = makeSidePair(wr.x, wr.y, off);
    [lm[23], lm[24]] = makeSidePair(hp.x, hp.y, off);
    [lm[25], lm[26]] = makeSidePair(kn.x, kn.y, off);
    [lm[27], lm[28]] = makeSidePair(an.x, an.y, off);
  };

  switch (cfg.simType) {
    case 'squat': {
      const shY = lerp(0.25, 0.42, p);
      const hpY = lerp(0.50, 0.67, p);
      const knX = lerp(0.06, 0.15, p);
      const knY = lerp(0.70, 0.68, p);
      setFront(
        shY - 0.09,
        0.08, shY,
        0.12, shY + 0.12,
        lerp(0.11, 0.08, p), shY + lerp(0.25, 0.09, p),
        0.06, hpY,
        knX, knY,
        0.075, 0.90
      );
      break;
    }

    case 'deadlift': {
      const shX = lerp(0.49, 0.63, p);
      const shY = lerp(0.26, 0.44, p);
      const hpX = lerp(0.49, 0.39, p);
      const hpY = lerp(0.50, 0.52, p);
      const wrX = lerp(0.51, 0.62, p);
      const wrY = lerp(0.56, 0.72, p);
      setSide(
        { x: lerp(0.49, 0.69, p), y: shY - 0.08 },
        { x: shX, y: shY },
        { x: lerp(shX, wrX, 0.5), y: lerp(shY, wrY, 0.5) },
        { x: wrX, y: wrY },
        { x: hpX, y: hpY },
        { x: lerp(0.49, 0.47, p), y: 0.70 },
        { x: 0.48, y: 0.90 }
      );
      break;
    }

    case 'curl': {
      const theta = lerp(Math.PI / 2 - 0.15, -Math.PI / 2 + 0.55, p);
      const elX = 0.10, elY = 0.42;
      const wrX = elX + Math.cos(theta) * 0.14 * 0.4;
      const wrY = elY + Math.sin(theta) * 0.14;
      setFront(0.16, 0.08, 0.26, elX, elY, wrX, wrY, 0.055, 0.52, 0.065, 0.71, 0.07, 0.90);
      break;
    }

    case 'overhead_press':
    case 'pike_press': {
      const elY = lerp(0.36, 0.17, p);
      const wrY = lerp(0.21, 0.06, p);
      const elX = lerp(0.15, 0.09, p);
      const wrX = lerp(0.14, 0.09, p);
      const headY = cfg.simType === 'pike_press' ? lerp(0.20, 0.24, p) : 0.18;
      setFront(headY, 0.08, 0.28, elX, elY, wrX, wrY, 0.055, 0.54, 0.065, 0.72, 0.07, 0.90);
      break;
    }

    case 'lateral_raise': {
      const angle = lerp(0.2, 1.52, p); // radians from vertical down
      const shX = 0.08, shY = 0.27;
      const elX = shX + Math.sin(angle) * 0.14;
      const elY = shY + Math.cos(angle) * 0.14;
      const wrX = elX + Math.sin(angle + 0.12) * 0.13;
      const wrY = elY + Math.cos(angle + 0.12) * 0.13;
      setFront(0.17, shX, shY, elX, elY, wrX, wrY, 0.055, 0.53, 0.065, 0.72, 0.07, 0.90);
      break;
    }

    case 'bench_press': {
      const sh = { x: 0.65, y: 0.60 };
      const el = { x: lerp(0.73, 0.65, p), y: lerp(0.68, 0.45, p) };
      const wr = { x: 0.65, y: lerp(0.51, 0.30, p) };
      setSide({ x: 0.77, y: 0.57 }, sh, el, wr, { x: 0.46, y: 0.61 }, { x: 0.32, y: 0.58 }, { x: 0.20, y: 0.72 });
      break;
    }

    case 'pulldown': {
      const elX = lerp(0.14, 0.15, p);
      const elY = lerp(0.20, 0.45, p);
      const wrX = lerp(0.17, 0.11, p);
      const wrY = lerp(0.08, 0.31, p);
      setFront(0.24, 0.08, 0.34, elX, elY, wrX, wrY, 0.06, 0.60, 0.09, 0.74, 0.09, 0.90);
      break;
    }

    case 'row': {
      const el = { x: lerp(0.55, 0.32, p), y: lerp(0.45, 0.54, p) };
      const wr = { x: lerp(0.69, 0.47, p), y: lerp(0.45, 0.56, p) };
      setSide({ x: 0.42, y: 0.33 }, { x: 0.41, y: 0.43 }, el, wr, { x: 0.42, y: 0.67 }, { x: 0.60, y: 0.67 }, { x: 0.78, y: 0.75 });
      break;
    }

    case 'tricep_pushdown': {
      const sh = { x: 0.46, y: 0.26 };
      const el = { x: 0.48, y: 0.41 };
      const wr = { x: lerp(0.59, 0.49, p), y: lerp(0.32, 0.56, p) };
      setSide({ x: 0.46, y: 0.17 }, sh, el, wr, { x: 0.46, y: 0.51 }, { x: 0.46, y: 0.70 }, { x: 0.46, y: 0.90 });
      break;
    }

    case 'lunge': {
      const hpX = lerp(0.50, 0.46, p);
      const hpY = lerp(0.48, 0.68, p);
      lm[0] = { x: hpX, y: hpY - 0.33 };
      lm[11] = { x: hpX - 0.01, y: hpY - 0.24 }; lm[12] = { x: hpX + 0.01, y: hpY - 0.24 };
      lm[13] = { x: hpX - 0.02, y: hpY - 0.11 }; lm[14] = { x: hpX + 0.02, y: hpY - 0.11 };
      lm[15] = { x: hpX, y: hpY + 0.02 };        lm[16] = { x: hpX + 0.02, y: hpY + 0.02 };
      lm[23] = { x: hpX - 0.01, y: hpY };        lm[24] = { x: hpX + 0.01, y: hpY };
      // Front leg
      lm[25] = { x: 0.62, y: lerp(0.68, 0.65, p) };
      lm[27] = { x: 0.62, y: 0.89 };
      // Back leg
      lm[26] = { x: 0.34, y: lerp(0.70, 0.85, p) };
      lm[28] = { x: 0.22, y: 0.88 };
      break;
    }

    case 'pushup':
    case 'incline_pushup': {
      const inc = cfg.simType === 'incline_pushup' ? -0.07 : 0;
      const shY = lerp(0.47, 0.62, p) + inc;
      const hpY = lerp(0.56, 0.65, p) + inc * 0.5;
      const knY = lerp(0.63, 0.68, p) + inc * 0.25;
      const el = { x: lerp(0.69, 0.60, p), y: lerp(0.60, 0.62, p) + inc };
      const wr = { x: 0.70, y: 0.74 + inc };
      setSide({ x: 0.77, y: shY - 0.04 }, { x: 0.69, y: shY }, el, wr, { x: 0.48, y: hpY }, { x: 0.33, y: knY }, { x: 0.18, y: 0.72 });
      break;
    }

    case 'plank': {
      const breath = Math.sin(t * 1.8) * 0.004;
      setSide(
        { x: 0.77, y: 0.46 + breath },
        { x: 0.69, y: 0.49 + breath },
        { x: 0.69, y: 0.62 },
        { x: 0.78, y: 0.63 },
        { x: 0.47, y: 0.55 + breath * 0.6 },
        { x: 0.33, y: 0.59 },
        { x: 0.18, y: 0.64 }
      );
      break;
    }

    case 'glute_bridge': {
      const hpY = lerp(0.76, 0.60, p);
      setSide(
        { x: 0.19, y: 0.74 },
        { x: 0.28, y: 0.76 },
        { x: 0.36, y: 0.76 },
        { x: 0.46, y: 0.76 },
        { x: 0.46, y: hpY },
        { x: 0.63, y: 0.59 },
        { x: 0.76, y: 0.78 }
      );
      break;
    }

    case 'jumping_jack': {
      const angle = lerp(0.24, 2.55, p);
      const shX = 0.08, shY = 0.28;
      const elX = shX + Math.sin(angle) * 0.13;
      const elY = shY + Math.cos(angle) * 0.13;
      const wrX = elX + Math.sin(angle) * 0.12;
      const wrY = elY + Math.cos(angle) * 0.12;
      const hop = Math.sin(p * Math.PI) * 0.03;
      setFront(0.18 - hop, shX, shY - hop, elX, elY - hop, wrX, wrY - hop, 0.055, 0.52 - hop, lerp(0.06, 0.11, p), 0.71 - hop, lerp(0.06, 0.16, p), 0.90 - hop);
      break;
    }

    case 'mountain_climber': {
      // One leg drives cleanly in while the other stays planted, smoothly cycling to cross both knee angle thresholds
      lm[0] = { x: 0.77, y: 0.43 };
      [lm[11], lm[12]] = makeSidePair(0.69, 0.46);
      [lm[13], lm[14]] = makeSidePair(0.70, 0.60);
      [lm[15], lm[16]] = makeSidePair(0.70, 0.74);
      [lm[23], lm[24]] = makeSidePair(0.46, 0.52);
      // Driving leg bends forward cleanly from extended straight (170°) to tucked knee (85°)
      lm[25] = { x: lerp(0.32, 0.61, pAlt), y: lerp(0.61, 0.63, pAlt) };
      lm[27] = { x: lerp(0.19, 0.46, pAlt), y: 0.72 };
      // Support leg stays nearly straight
      lm[26] = { x: 0.32, y: 0.61 };
      lm[28] = { x: 0.19, y: 0.72 };
      break;
    }

    case 'dip': {
      const shY = lerp(0.35, 0.49, p);
      const hpY = lerp(0.57, 0.70, p);
      setSide(
        { x: 0.42, y: shY - 0.09 },
        { x: 0.42, y: shY },
        { x: lerp(0.38, 0.31, p), y: lerp(0.44, 0.49, p) },
        { x: 0.36, y: 0.54 },
        { x: 0.47, y: hpY },
        { x: 0.62, y: 0.69 },
        { x: 0.77, y: 0.85 }
      );
      break;
    }

    default: {
      const shY = lerp(0.25, 0.41, p);
      setFront(shY - 0.09, 0.08, shY, 0.12, shY + 0.12, 0.11, shY + 0.25, 0.06, lerp(0.50, 0.66, p), lerp(0.06, 0.14, p), 0.70, 0.075, 0.90);
      break;
    }
  }

  return lm;
}

export async function loadMediaPipePose() {
  const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
  const fileset = await vision.FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );
  return vision.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
      delegate: 'GPU'
    },
    runningMode: 'VIDEO',
    numPoses: 1
  });
}
