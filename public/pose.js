// Real-time Pose Form Check Engine for Akhada
// Uses MediaPipe Pose Landmarker (CDN) when camera is started,
// with a smooth skeleton simulation fallback for webcam-less testing.

const CONNECTIONS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28]
];

export const EXERCISES = {
  gym: [
    { id: 'Squats', label: 'Barbell / Goblet Squats', joint: 'knee', cue: 'Break parallel safely & keep chest upright.' },
    { id: 'Bicep Curls', label: 'Dumbbell Bicep Curls', joint: 'elbow', cue: 'Pin elbows to ribs — avoid swinging back.' },
    { id: 'Shoulder Press', label: 'Overhead Shoulder Press', joint: 'elbow', cue: 'Press straight up without overarching lower back.' },
    { id: 'Deadlift', label: 'Romanian Deadlift', joint: 'hip', cue: 'Hinge hips back with a neutral spine.' },
    { id: 'Bench Press', label: 'Bench / Chest Press', joint: 'elbow', cue: 'Control descent & avoid excessive elbow flare.' }
  ],
  home: [
    { id: 'Bodyweight Squats', label: 'Bodyweight Squats', joint: 'knee', cue: 'Knees track over toes, weight in mid-foot.' },
    { id: 'Push-ups', label: 'Push-ups', joint: 'elbow', cue: 'Keep body in one straight line — no hip sag.' },
    { id: 'Lunges', label: 'Reverse Lunges', joint: 'knee', cue: 'Keep front shin steady & torso tall.' },
    { id: 'Pike Press', label: 'Pike Shoulder Press', joint: 'elbow', cue: 'Lower head gently in front of hands.' },
    { id: 'Plank', label: 'Core Plank Hold', joint: 'hip', cue: 'Squeeze glutes & keep hips level.' }
  ]
};

export function calcAngle(a, b, c) {
  if (!a || !b || !c) return 0;
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180) / Math.PI);
  if (angle > 180) angle = 360 - angle;
  return Math.round(angle);
}

export function drawSkeleton(ctx, landmarks, width, height, color = '#c8ff3e') {
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  for (const [start, end] of CONNECTIONS) {
    const p1 = landmarks[start];
    const p2 = landmarks[end];
    if (!p1 || !p2) continue;
    ctx.beginPath();
    ctx.moveTo(p1.x * width, p1.y * height);
    ctx.lineTo(p2.x * width, p2.y * height);
    ctx.stroke();
  }

  for (const idx of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    const p = landmarks[idx];
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0e11';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color === '#ef4444' ? '#fca5a5' : '#ff5722';
    ctx.stroke();
  }
  ctx.restore();
}

export function evaluateLandmarks(landmarks, exerciseName) {
  const ls = landmarks[11], rs = landmarks[12];
  const le = landmarks[13], re = landmarks[14];
  const lw = landmarks[15], rw = landmarks[16];
  const lh = landmarks[23], rh = landmarks[24];
  const lk = landmarks[25], rk = landmarks[26];
  const la = landmarks[27], ra = landmarks[28];

  const elbowAngle = Math.round((calcAngle(ls, le, lw) + calcAngle(rs, re, rw)) / 2);
  const hipAngle = Math.round((calcAngle(ls, lh, lk) + calcAngle(rs, rh, rk)) / 2);
  const kneeAngle = Math.round((calcAngle(lh, lk, la) + calcAngle(rh, rk, ra)) / 2);
  const shoulderAngle = Math.round((calcAngle(lh, ls, le) + calcAngle(rh, rs, re)) / 2);

  // Rough torso tilt relative to vertical
  const midShoulder = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  const midHip = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const torsoTilt = Math.round(Math.abs((Math.atan2(midShoulder.x - midHip.x, midHip.y - midShoulder.y) * 180) / Math.PI));

  const issues = [];
  if (exerciseName.toLowerCase().includes('squat')) {
    if (torsoTilt > 38) issues.push('Torso leaning too far forward (back strain risk)');
    if (kneeAngle > 125 && kneeAngle < 160) issues.push('Shallow squat depth — control lower slowly');
  } else if (exerciseName.toLowerCase().includes('curl')) {
    if (shoulderAngle > 45) issues.push('Elbows drifting forward — keep elbows pinned');
    if (torsoTilt > 22) issues.push('Swinging torso for momentum (lower back risk)');
  } else if (exerciseName.toLowerCase().includes('push-up') || exerciseName.toLowerCase().includes('plank')) {
    if (hipAngle < 150) issues.push('Hips sagging/piking — squeeze core & glutes');
  } else if (exerciseName.toLowerCase().includes('press')) {
    if (torsoTilt > 22) issues.push('Overarching lower back during press');
  } else if (exerciseName.toLowerCase().includes('deadlift')) {
    if (torsoTilt > 68) issues.push('Torso rounding/dropping too low — brace core');
  } else if (exerciseName.toLowerCase().includes('lunge')) {
    if (torsoTilt > 28) issues.push('Chest collapsing forward on lunge');
  }

  return {
    angles: {
      shoulder: shoulderAngle,
      elbow: elbowAngle,
      hip: hipAngle,
      knee: kneeAngle,
      torsoTilt
    },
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

// Generates a realistic animated 2D skeleton for demo mode (no webcam required)
export function buildSimulatedFrame(t, exerciseName) {
  const phase = (Math.sin(t * 2.2) + 1) / 2; // 0..1 rep cycle
  const lower = exerciseName.toLowerCase();
  const isSquat = lower.includes('squat') || lower.includes('lunge') || lower.includes('deadlift');
  const isCurl = lower.includes('curl');

  const drop = isSquat ? phase * 0.14 : 0;
  const tilt = isSquat && phase > 0.65 ? 0.08 : isCurl && phase > 0.72 ? 0.04 : 0;
  const wristY = isCurl ? 0.56 - phase * 0.24 : 0.48 + drop;

  const lm = [];
  lm[11] = { x: 0.44 + tilt, y: 0.25 + drop }; // L shoulder
  lm[12] = { x: 0.56 + tilt, y: 0.25 + drop }; // R shoulder
  lm[13] = { x: 0.40 + tilt, y: 0.40 + drop }; // L elbow
  lm[14] = { x: 0.60 + tilt, y: 0.40 + drop }; // R elbow
  lm[15] = { x: 0.39 + tilt, y: wristY };      // L wrist
  lm[16] = { x: 0.61 + tilt, y: wristY };      // R wrist
  lm[23] = { x: 0.45, y: 0.52 + drop };        // L hip
  lm[24] = { x: 0.55, y: 0.52 + drop };        // R hip
  lm[25] = { x: 0.43 - drop * 0.3, y: 0.71 };  // L knee
  lm[26] = { x: 0.57 + drop * 0.3, y: 0.71 };  // R knee
  lm[27] = { x: 0.43, y: 0.89 };               // L ankle
  lm[28] = { x: 0.57, y: 0.89 };               // R ankle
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
