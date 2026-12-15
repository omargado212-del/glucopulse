const KEYS = {
  profile: 'glucopulse_profile_v1',
  readings: 'glucopulse_readings_v1',
  meds: 'glucopulse_meds_v1'
};

const SEED_READINGS = [
  { id: 1, val: 104, ctx: 'Fasting (صائم)', sym: [], notes: 'Morning check', time: 'Today, 08:00' },
  { id: 2, val: 148, ctx: 'Post-Meal (بعد الأكل بساعتين)', sym: [], notes: 'Lunch', time: 'Today, 15:10' },
  { id: 3, val: 122, ctx: 'Bedtime (قبل النوم)', sym: [], notes: 'Stable', time: 'Yesterday, 23:00' }
];

const SEED_MEDS = [
  { id: 1, name: 'Metformin XR', dose: '500 mg — After dinner' }
];

const memoryStore = {};

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {}
  return Object.prototype.hasOwnProperty.call(memoryStore, key)
    ? memoryStore[key]
    : fallback;
}

function saveJson(key, data) {
  memoryStore[key] = data;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function evaluateGlucose(val, symptoms = []) {
  const hasSevereSymptom = symptoms.some((s) =>
    s.includes('غثيان') || s.includes('دوخة') || s.includes('زغللة')
  );

  if (val < 70) {
    return {
      level: 'danger',
      badge: 'هبوط منخفض · LOW (<70)',
      headline: '🚨 تنبيه هبوط سكر! تصرّف فوراً قبل الكشف',
      advice: [
        'طبق قاعدة 15-15: خذ 15 جرام كربوهيدرات سريعة فوراً (نصف كوب عصير أو 3 تمرات أو ملعقة عسل).',
        'اجلس واسترح ولا تقُد سيارة أو تعمل مجهوداً بدنياً.',
        'قِس السكر مرة أخرى بعد 15 دقيقة؛ إذا ظل أقل من 70 كرر الجرعة وتواصل مع الطبيب أو الطوارئ فوراً.'
      ]
    };
  }

  if (val > 250 || (val > 200 && hasSevereSymptom)) {
    return {
      level: 'danger',
      badge: 'ارتفاع حاد · HIGH ALERT',
      headline: '🚨 ارتفاع ملحوظ في السكر! خطوات عاجلة لحين الكشف',
      advice: [
        'اشرب ماءً تدريجياً للمساعدة على تقليل تركيز الجلوكوز وتجنب الجفاف.',
        'تجنّب التمارين الرياضية العنيفة حالياً.',
        'إذا كنت تعاني من قيء مستمر أو ألم بالبطن أو تنفس سريع أو ارتفاع مستمر، توجه لأقرب طوارئ فوراً وافحص الكيتونات.'
      ]
    };
  }

  if (val > 180 || hasSevereSymptom) {
    return {
      level: 'warn',
      badge: 'مرتفع نسبياً · ELEVATED',
      headline: '⚠️ قراءة أعلى من المعتاد أو مصحوبة بأعراض',
      advice: [
        'اشرب كوب ماء وتجنب السكريات والنشويات البسيطة خلال الساعتين القادمتين.',
        'راقب القراءة بعد ساعتين وسجّل أي أعراض جديدة لتعرضها على الطبيب في الكشف.'
      ]
    };
  }

  return {
    level: 'ok',
    badge: 'ضمن النطاق · IN RANGE',
    headline: '✅ قراءة مستقرة ومطمئنة',
    advice: [
      'استمر على نظامك الغذائي ومواعيد أدويتك كما حددها طبيبك، وواظب على تسجيل القراءات.'
    ]
  };
}

function runAiAdvisor(queryText) {
  const q = String(queryText || '').trim().toLowerCase();
  const readings = loadJson(KEYS.readings, SEED_READINGS);
  const latest = readings[0]?.val;

  let title = '🤖 توصيات المساعد الذكي لحد ما تكشف:';
  let points = [
    'سجّل قراءات السكر في أوقات مختلفة (صائم وبعد الأكل بساعتين) مع الوقت والأعراض لعرضها على الطبيب.',
    'التزم بالأدوية أو جرعات الإنسولين المقررة لك ولا تغيّر جرعة من تلقاء نفسك دون استشارة طبيبك.',
    'جهّز قائمة بأي أعراض جديدة (دوخة، عطش زائد، غثيان، تنميل) لذكرها في موعد الكشف.'
  ];

  if (q.includes('رعش') || q.includes('عرق') || q.includes('دوخ') || q.includes('واطي') || q.includes('هبوط') || (latest && latest < 70)) {
    title = '🚨 إرشادات فورية لاحتمال هبوط السكر لحين الكشف:';
    points = [
      'خذ 15 جرام كربوهيدرات سريعة فوراً (عصير فواكه، سكر/عسل، أو أقراص جلوكوز) وانتظر 15 دقيقة ثم أعد القياس.',
      'اجلس في مكان آمن ولا تترك نفسك وحيداً إذا كنت تشعر بدوخة شديدة.',
      'إذا لم يتحسن السكر أو حدث إغماء/قيء، اطلب مساعدة طبية فورية وفعّل زر SOS.'
    ];
  } else if (q.includes('عالي') || q.includes('عطش') || q.includes('ترجيع') || q.includes('غثيان') || (latest && latest > 250)) {
    title = '⚠️ إرشادات لارتفاع السكر أو الأعراض المزعجة لحين الكشف:';
    points = [
      'اشرب ماءً بانتظام وابتعد عن المشروبات المحلاة والوجبات الثقيلة.',
      'إذا صاحب الارتفاع قيء، آلام في البطن، ضيق نفس، أو نعاس شديد، اذهب للطوارئ فوراً ولا تنتظر الموعد.'
    ];
  }

  const box = document.getElementById('ai-response-box');
  box.innerHTML = `
    <strong>${escapeHtml(title)}</strong>
    <ul>${points.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
    <p class="muted-sm mt-12">ملاحظة: هذه إرشادات توعوية أولية وليست بديلاً عن التشخيص الطبي.</p>
  `;
}

let alarmTimerId = null;
let audioCtx = null;

function playBeepTone() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const notes = [
      { freqStart: 880, freqEnd: 1174.66, offset: 0, dur: 0.22 },
      { freqStart: 1174.66, freqEnd: 880, offset: 0.26, dur: 0.22 },
      { freqStart: 987.77, freqEnd: 1318.51, offset: 0.52, dur: 0.25 }
    ];

    notes.forEach(({ freqStart, freqEnd, offset, dur }) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + offset + dur);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.55, now + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    });
  } catch {}
}

function startEmergencyAlarm(repeatEveryMs = 2600) {
  stopEmergencyAlarm();
  playBeepTone();
  alarmTimerId = setInterval(playBeepTone, repeatEveryMs);
}

function stopEmergencyAlarm() {
  if (alarmTimerId) {
    clearInterval(alarmTimerId);
    alarmTimerId = null;
  }
}

function renderDashboard() {
  const readings = loadJson(KEYS.readings, SEED_READINGS);
  const latestEl = document.getElementById('kpi-latest');
  const statusEl = document.getElementById('kpi-status');
  const a1cEl = document.getElementById('kpi-a1c');
  const tirEl = document.getElementById('kpi-tir');
  const banner = document.getElementById('alert-banner');
  const logsEl = document.getElementById('recent-logs');
  const countEl = document.getElementById('logs-count');

  if (countEl) {
    countEl.textContent = `${readings.length} logs`;
  }

  if (!readings.length) {
    if (latestEl) latestEl.textContent = '--';
    if (a1cEl) a1cEl.textContent = '--%';
    if (tirEl) tirEl.textContent = '--%';
    if (banner) banner.hidden = true;
    if (logsEl) logsEl.innerHTML = `<p class="muted-sm">لا توجد قراءات بعد. ابدأ من تبويب "تسجيل".</p>`;
    if (typeof stopEmergencyAlarm === 'function') stopEmergencyAlarm();
    drawChart([]);
    return;
  }

  const latest = readings[0];
  const evalRes = evaluateGlucose(latest.val, latest.sym);

  if (latestEl) latestEl.textContent = `${latest.val}`;
  if (statusEl) statusEl.textContent = latest.ctx.split(' ')[0];

  const avg = readings.reduce((acc, r) => acc + Number(r.val), 0) / readings.length;
  const estA1c = ((avg + 46.7) / 28.7).toFixed(1);
  const inRangeCount = readings.filter((r) => r.val >= 70 && r.val <= 180).length;
  const tirPct = Math.round((inRangeCount / readings.length) * 100);

  if (a1cEl) a1cEl.textContent = `${estA1c}%`;
  if (tirEl) tirEl.textContent = `${tirPct}%`;

  if (banner) {
    banner.hidden = false;
    banner.className = `alert-box ${evalRes.level}`;
    banner.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <strong>${escapeHtml(evalRes.headline)}</strong>
        ${evalRes.level === 'danger' ? `<button type="button" class="btn-ghost" id="stop-alarm-btn">🔇 إيقاف الصوت</button>` : ''}
      </div>
      <ul style="margin:8px 18px 0 0;">${evalRes.advice.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
    `;
  }

  if (evalRes.level === 'danger' && typeof startEmergencyAlarm === 'function') {
    startEmergencyAlarm(3500);
    document.getElementById('stop-alarm-btn')?.addEventListener('click', () => {
      stopEmergencyAlarm();
      const b = document.getElementById('stop-alarm-btn');
      if (b) b.textContent = '🔕 تم الكتم';
    });
  } else if (typeof stopEmergencyAlarm === 'function') {
    stopEmergencyAlarm();
  }

  if (logsEl) {
    logsEl.innerHTML = readings.slice(0, 6).map((r) => {
      const color = r.val < 70 || r.val > 250 ? '#f43f5e' : r.val > 180 ? '#fbbf24' : '#34d399';
      return `
        <div class="log-item">
          <div>
            <div class="log-num" style="color:${color};">${escapeHtml(r.val)} <small style="font-size:0.75rem;color:#94a3b8;">mg/dL</small></div>
            <div class="muted-sm">${escapeHtml(r.ctx)} · ${escapeHtml(r.time)}</div>
            ${r.sym?.length ? `<div class="muted-sm" style="color:#fda4af;">أعراض: ${escapeHtml(r.sym.join('، '))}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  drawChart(readings.slice(0, 8).reverse());
}




function drawChart(points) {
  const canvas = document.getElementById('glucose-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (points.length < 2) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px Cairo, sans-serif';
    ctx.fillText('سجّل قراءتين أو أكثر لرسم المنحنى...', 24, h / 2);
    return;
  }

  const pad = 28;
  const vals = points.map((p) => p.val);
  const minV = Math.min(50, ...vals) - 10;
  const maxV = Math.max(220, ...vals) + 15;

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = pad + ((h - pad * 2) / 3) * i;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
  }

  const getX = (idx) => pad + (idx / (points.length - 1)) * (w - pad * 2);
  const getY = (val) => h - pad - ((val - minV) / (maxV - minV)) * (h - pad * 2);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = getX(i);
    const y = getY(p.val);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  points.forEach((p, i) => {
    const x = getX(i);
    const y = getY(p.val);
    ctx.fillStyle = p.val < 70 || p.val > 250 ? '#f43f5e' : p.val > 180 ? '#fbbf24' : '#34d399';
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function renderMedsAndProfile() {
  const profile = loadJson(KEYS.profile, null);
  const meds = loadJson(KEYS.meds, SEED_MEDS);
  const summaryEl = document.getElementById('patient-summary');
  const badgeEl = document.getElementById('p-badge');
  const medsEl = document.getElementById('meds-list');

  if (profile) {
    badgeEl.textContent = profile.type;
    summaryEl.innerHTML = `
      <div><strong>الاسم:</strong> ${escapeHtml(profile.name)}</div>
      <div><strong>فصيلة الدم:</strong> ${escapeHtml(profile.blood)}</div>
      <div><strong>رقم الطوارئ:</strong> ${escapeHtml(profile.emergency)}</div>
    `;
  }

  medsEl.innerHTML = meds.length
    ? meds.map((m) => `
        <div class="log-item">
          <div>
            <strong>${escapeHtml(m.name)}</strong>
            <div class="muted-sm">${escapeHtml(m.dose)}</div>
          </div>
          <button type="button" class="btn-ghost del-med" data-id="${m.id}">حذف</button>
        </div>
      `).join('')
    : `<p class="muted-sm">لا توجد أدوية مضافة بعد.</p>`;

  medsEl.querySelectorAll('.del-med').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const updated = loadJson(KEYS.meds, SEED_MEDS).filter((x) => x.id !== id);
      saveJson(KEYS.meds, updated);
      renderMedsAndProfile();
    });
  });
}

function showAppOrAuth() {
  const profile = loadJson(KEYS.profile, null);
  const authView = document.getElementById('auth-view');
  const mainApp = document.getElementById('main-app');
  const bottomNav = document.getElementById('bottom-nav');
  const subEl = document.getElementById('header-patient-sub');

  if (profile) {
    authView.hidden = true;
    mainApp.hidden = false;
    bottomNav.hidden = false;
    subEl.textContent = `${profile.name} · ${profile.type}`;
    renderDashboard();
    renderMedsAndProfile();
  } else {
    authView.hidden = false;
    mainApp.hidden = true;
    bottomNav.hidden = true;
    subEl.textContent = 'Patient Login';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Profile login
  document.getElementById('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const profile = {
      name: document.getElementById('p-name').value.trim(),
      type: document.getElementById('p-type').value,
      blood: document.getElementById('p-blood').value,
      emergency: document.getElementById('p-emergency').value.trim()
    };
    if (!profile.name || !profile.emergency) return;
    saveJson(KEYS.profile, profile);
    showAppOrAuth();
  });

  // Switch profile / logout
  document.getElementById('logout-btn').addEventListener('click', () => {
    const profile = loadJson(KEYS.profile, null);
    if (!profile) return;
    localStorage.removeItem(KEYS.profile);
    showAppOrAuth();
  });

  // Tabs
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Symptom chips
  document.querySelectorAll('#symptoms-chips .chip').forEach((chip) => {
    chip.addEventListener('click', () => chip.classList.toggle('active'));
  });

  // Log reading
  document.getElementById('reading-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = Number(document.getElementById('r-value').value);
    const ctx = document.getElementById('r-context').value;
    const notes = document.getElementById('r-notes').value.trim();
    const sym = [...document.querySelectorAll('#symptoms-chips .chip.active')].map((c) => c.dataset.sym);

    if (!(val >= 25 && val <= 650)) return;

    const readings = loadJson(KEYS.readings, SEED_READINGS);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    readings.unshift({ id: Date.now(), val, ctx, sym, notes, time: `Today, ${nowTime}` });
    saveJson(KEYS.readings, readings);

    e.target.reset();
    document.querySelectorAll('#symptoms-chips .chip').forEach((c) => c.classList.remove('active'));

    document.querySelector('.nav-tab[data-tab="tab-dashboard"]').click();
    renderDashboard();
  });

  // AI form & quick prompts
  document.getElementById('ai-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('ai-input');
    runAiAdvisor(input.value);
    input.value = '';
  });

  document.querySelectorAll('.prompt-chip').forEach((btn) => {
    btn.addEventListener('click', () => runAiAdvisor(btn.dataset.q));
  });

  // Meds form
  document.getElementById('med-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('m-name').value.trim();
    const dose = document.getElementById('m-dose').value.trim();
    if (!name || !dose) return;
    const meds = loadJson(KEYS.meds, SEED_MEDS);
    meds.unshift({ id: Date.now(), name, dose });
    saveJson(KEYS.meds, meds);
    e.target.reset();
    renderMedsAndProfile();
  });

  // Doctor summary export
  document.getElementById('export-report-btn').addEventListener('click', async () => {
    const profile = loadJson(KEYS.profile, {});
    const readings = loadJson(KEYS.readings, SEED_READINGS);
    const summary = [
      `GlucoPulse AI Report - ${profile.name || 'Patient'} (${profile.type || ''})`,
      ...readings.slice(0, 5).map((r) => `• ${r.val} mg/dL (${r.ctx}) - ${r.time}`)
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
    } catch {}
    const note = document.getElementById('report-copied');
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 2500);
  });

  // SOS Modal
  const sosModal = document.getElementById('sos-modal');
  document.getElementById('sos-open-btn').addEventListener('click', () => {
    const profile = loadJson(KEYS.profile, {});
    document.getElementById('sos-details').textContent =
      `المريض: ${profile.name || 'غير محدد'} | فصيلة الدم: ${profile.blood || '--'} | رقم الطوارئ: ${profile.emergency || '--'}`;
    document.getElementById('sos-call-link').href = `tel:${profile.emergency || '123'}`;
    sosModal.hidden = false;
  });

  document.getElementById('sos-close-btn').addEventListener('click', () => {
    sosModal.hidden = true;
  });

  showAppOrAuth();
});

 