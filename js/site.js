/* ==========================================================================
   XniperBuilds — Shared Site Interactions (Living Canvas System)
   - 5-Theme CSS Variable + Live WebGL Sync (persisted across all pages)
   - Accessible Mobile Navigation Drawer (Escape + outside click)
   - Layered Cursor-Trail Reveal (Source-Mesh Torch)
   - Living-Glass Buttons (Cursor Rim + Magnetic Pull + WebGL Field Reaction)
   - Glass Pane Specular Hover & Subtle Tilt
   - Copy-Email Affordance
   - Homepage Modules (Build Count, Product Facts Sync, Idea->Launch Blueprint, Phase Rail & Morph)
   - Single-Source Product Facts Registry (SITE_PRODUCTS)
   - GitHub Latest Release Version + File Size Decorator ([data-dl])
   - Accessible Modal Dialogs (Escape + Backdrop Close + Focus Return)
   - Lazy-Loaded Continuous WebGL2 Field (home / inner / calm modes)
   ========================================================================== */

const STORAGE_KEY = 'xb-theme';
const LEGACY_STORAGE_KEY = 'xb-c5-theme';
const VALID_THEMES = ['nebula', 'crystal', 'biolum', 'dusk', 'alabaster'];
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const PHASE_NAMES = [
  '01 · WAVE — HERO',
  '02 · MATRIX — ZONE 01 SOFTWARE',
  '03 · APERTURE — ZONE 02 TOOLS',
  '04 · VORTEX — ZONE 03 GAMES',
  '05 · HORIZON — BLUEPRINT & STUDIO',
];

const CHAPTER_IDS = [
  'genesis',
  'zone-software',
  'zone-tools',
  'zone-games',
  'blueprint-process',
];

/* ---------- SINGLE SOURCE OF TRUTH: PRODUCT VERSIONS, STATUS & TAGS ---------- */
export const SITE_PRODUCTS = {
  'riplox-desktop': {
    name: 'Riplox Desktop',
    platform: 'Windows 10 & 11 (64-bit)',
    version: '1.8.1',
    status: 'live-github',
    cardTag: 'WIN · v1.8.1',
    cardTagClass: '',
    heroTag: 'WINDOWS 10 & 11 · v1.8.1 · GPL-3.0',
    repo: 'xniperbuilds/riplox-desktop',
  },
  sortwyn: {
    name: 'Sortwyn',
    platform: 'Windows 10 & 11 (64-bit)',
    version: '0.1.0',
    status: 'live-github',
    cardTag: 'WIN · v0.1.0 · FREE',
    cardTagClass: '',
    heroTag: 'WINDOWS 10 & 11 · v0.1.0 · GPL-3.0',
    repo: 'xniperbuilds/sortwyn',
  },
  zoneshot: {
    name: 'ZoneShot',
    platform: 'Windows 10 & 11 (64-bit)',
    version: '0.6.0',
    status: 'live-github',
    cardTag: 'WIN · v0.6.0 · FREE',
    cardTagClass: '',
    heroTag: 'WINDOWS 10 & 11 · v0.6.0 · GPL-3.0',
    repo: 'xniperbuilds/zoneshot',
  },
  'riplox-android': {
    name: 'Riplox for Android',
    platform: 'Android 8.0+',
    version: '1.1.1',
    status: 'live-github',
    cardTag: 'AND · v1.1.1',
    cardTagClass: '',
    repo: 'xniperbuilds/riplox',
  },
  'riplox-tt': {
    name: 'Riplox TT',
    shortName: 'Riplox TT',
    platform: 'Android 8.0+',
    version: '1.3.1',
    status: 'live-play',
    cardTag: 'PLAY · v1.3.1',
    cardTagClass: 'cell-tag--open',
    testingTag: 'LIVE ON PLAY',
    testingTagClass: 'cell-tag--open',
    repo: 'xniperbuilds/riplox-tt',
  },
  'riplox-ig': {
    name: 'Riplox IG',
    shortName: 'Riplox IG',
    platform: 'Android 8.0+',
    version: null,
    status: 'live-play',
    cardTag: 'PLAY · LIVE',
    cardTagClass: 'cell-tag--open',
    testingTag: 'LIVE ON PLAY',
    testingTagClass: 'cell-tag--open',
    repo: 'xniperbuilds/riplox-ig',
  },
  cipherly: {
    name: 'Cipherly',
    shortName: 'Cipherly',
    platform: 'Android 8.0+',
    version: '1.1.0',
    status: 'live-play',
    cardTag: 'PLAY · v1.1.0 · FREE',
    cardTagClass: 'cell-tag--open',
    testingTag: 'LIVE ON PLAY',
    testingTagClass: 'cell-tag--open',
    repo: 'xniperbuilds/cipherly',
  },
  jff: {
    name: 'JFF Stylish Name',
    shortName: 'JFF',
    platform: 'Android 7.0+',
    version: '1.0.3',
    status: 'closed-test',
    cardTag: 'CLOSED TEST · v1.0.3',
    cardTagClass: 'cell-tag--test',
    testingTag: 'CLOSED TEST',
    testingTagClass: 'cell-tag--test',
    repo: 'xniperbuilds/jff-stylish-name',
  },
  'jff-crosshair': {
    name: 'JFF Crosshair Pro',
    shortName: 'Crosshair',
    platform: 'Android 8.0+',
    version: '1.2.0',
    status: 'closed-test',
    cardTag: 'CLOSED TEST · v1.2.0',
    cardTagClass: 'cell-tag--test',
    testingTag: 'CLOSED TEST',
    testingTagClass: 'cell-tag--test',
    repo: 'xniperbuilds/jff-crosshair-pro',
  },
  'jff-family': {
    name: 'JFF Family',
    platform: 'Android',
    version: null,
    status: 'closed-test',
    cardTag: 'ANDROID · PLAY CLOSED TEST',
    cardTagClass: 'cell-tag--test',
    repo: null,
  },
  brigata: {
    name: 'Brigata',
    platform: 'Windows 10 & 11 + Android',
    version: '0.2.0',
    status: 'live-github',
    cardTag: 'WIN + ANDROID · v0.2.0',
    cardTagClass: 'cell-tag--open',
    repo: 'xniperbuilds/brigata',
  },
  clutch: {
    name: 'Clutch',
    platform: 'Android 8.0+',
    version: null,
    status: 'coming-soon',
    cardTag: 'ANDROID · COMING SOON',
    cardTagClass: 'cell-tag--games',
    repo: null,
  },
  'xniper-social-studio': {
    name: 'Xniper Social Studio',
    platform: 'Windows, macOS, Linux',
    version: '1.30.0',
    status: 'paid',
    cardTag: 'v1.30.0 · $29 ONE-TIME',
    cardTagClass: 'cell-tag--tools',
    heroTag: 'CREATIVE TOOLKIT · V1.30.0',
    repo: null,
  },
};

const TAG_VARIANT_CLASSES = ['cell-tag--open', 'cell-tag--test', 'cell-tag--tools', 'cell-tag--games'];

const LIVE_PLAY_APPS = Object.values(SITE_PRODUCTS).filter((p) => p.status === 'live-play');
const CLOSED_TEST_APPS = Object.values(SITE_PRODUCTS).filter(
  (p) => p.status === 'closed-test' && p.repo
);

const BLUEPRINT_STAGES = {
  idea: {
    title: '01 · Scope the real bottleneck',
    desc: 'Every product starts from an everyday snag — paper ledgers, paywalled downloads, or ad-heavy web tools.',
    specs: [
      'DELIVERABLE: Workflow spec + brand system',
      'DISCIPLINE: Offline-first where possible',
      'SCOPE: Zero bloat, zero dark patterns',
    ],
    ctaLabel: 'Commission custom software',
    ctaHref: '/custom-software/',
  },
  build: {
    title: '02 · Machine the native core',
    desc: 'Lean Windows installers, native Android apps, and zero-signup web utilities with open GitHub repos.',
    specs: [
      'STACK: Native Windows, Android & Web',
      'OPEN SOURCE: Riplox, Cipherly, RipClips',
      'CHECKSUMS: SHA-256 on every release',
    ],
    ctaLabel: 'Browse Open Source',
    ctaHref: '/open-source/',
  },
  test: {
    title: '03 · 14-day real-phone proving bench',
    desc: 'Real testers run every Android build for 14 continuous days before Play Store launch and unlock paid apps free.',
    specs: [
      `LIVE ON PLAY: ${LIVE_PLAY_APPS.map((p) => p.name).join(' · ')}`,
      `CLOSED TEST: ${CLOSED_TEST_APPS.map((p) => p.name).join(' · ')}`,
      'REWARD: Free access to paid apps',
    ],
    ctaLabel: 'Join App Testing',
    ctaHref: '/app-testing/',
  },
  launch: {
    title: '04 · Ship cleanly, then sharpen',
    desc: 'Downloaders update in place, web tools stay free, games stay instant, and business buyers talk direct.',
    specs: [
      'LIVE WEB: xnipertools.com · xniperarcade.me',
      'DIRECT SUPPORT: hello@xniperbuilds.com',
      'NO LOCK-IN: Your files stay yours',
    ],
    ctaLabel: 'Explore all builds',
    ctaHref: '#zone-software',
  },
};

/* ---------- 0. SINGLE-SOURCE-OF-TRUTH BUILD COUNT & PRODUCT FACTS ---------- */
function syncProductFacts() {
  document.querySelectorAll('[data-product-tag]').forEach((el) => {
    const prod = SITE_PRODUCTS[el.dataset.productTag];
    if (!prod) return;
    const mode = el.dataset.productTagMode || 'card';
    let text = '';
    let variant = null;
    if (mode === 'testing') {
      text = prod.testingTag || '';
      variant = prod.testingTagClass ?? '';
    } else if (mode === 'hero') {
      text = prod.heroTag || '';
    } else {
      text = prod.cardTag || '';
      variant = prod.cardTagClass ?? '';
    }
    if (text) el.textContent = text;
    if (variant !== null && el.classList.contains('cell-tag')) {
      TAG_VARIANT_CLASSES.forEach((cls) => el.classList.remove(cls));
      if (variant) el.classList.add(variant);
    }
  });

  document.querySelectorAll('[data-product-version]').forEach((el) => {
    const prod = SITE_PRODUCTS[el.dataset.productVersion];
    if (!prod || !prod.version) return;
    const fmt = el.dataset.productVersionFormat || 'v';
    if (fmt === 'raw') {
      el.textContent = prod.version;
    } else if (fmt === 'upper') {
      el.textContent = `V${prod.version}`;
    } else {
      el.textContent = `v${prod.version}`;
    }
  });

  const liveShort = LIVE_PLAY_APPS.map((p) => p.shortName || p.name).join(' · ');
  const closedShort = CLOSED_TEST_APPS.map((p) => p.shortName || p.name).join(' · ');
  document.querySelectorAll('[data-testing-summary]').forEach((el) => {
    if (el.dataset.testingSummary === 'mini') {
      el.textContent = `Live on Play: ${liveShort} | Closed test: ${closedShort}`;
    }
  });
}
syncProductFacts();

function syncBuildCount() {
  const builds = document.querySelectorAll('[data-product-build]');
  const count = builds.length;
  if (!count) return;
  const plural = count === 1 ? 'Build' : 'Builds';
  document.querySelectorAll('[data-build-count]').forEach((el) => {
    const kind = el.dataset.buildCount;
    if (kind === 'kicker') {
      el.textContent = `${count} Active ${plural}`;
    } else if (kind === 'cta') {
      el.textContent = `Explore ${count} ${plural.toLowerCase()}`;
    } else {
      el.textContent = String(count);
    }
  });
}
syncBuildCount();

/* ---------- 1. THEME SWITCHER (5 THEMES SYNCED SITE-WIDE) ---------- */
function readSavedTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved && VALID_THEMES.includes(saved)) return saved;
  } catch (_) {}
  const current = document.documentElement.dataset.theme;
  return VALID_THEMES.includes(current) ? current : 'nebula';
}

function applyTheme(theme) {
  const safe = VALID_THEMES.includes(theme) ? theme : 'nebula';
  document.documentElement.dataset.theme = safe;
  try {
    localStorage.setItem(STORAGE_KEY, safe);
  } catch (_) {}
  document.querySelectorAll('.lc-theme-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.themePick === safe ? 'true' : 'false');
  });
  window.dispatchEvent(new CustomEvent('xb-theme-change', { detail: { theme: safe } }));
}

document.querySelectorAll('.lc-theme-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.themePick));
});
applyTheme(readSavedTheme());

/* ---------- 2. MOBILE NAVIGATION DRAWER ---------- */
const menuBtn = document.getElementById('lc-menu-btn');
const drawer = document.getElementById('lc-mobile-drawer');

function closeDrawer(restoreFocus = false) {
  if (!drawer || drawer.hidden) return;
  drawer.hidden = true;
  if (menuBtn) {
    menuBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) menuBtn.focus();
  }
}

if (menuBtn && drawer) {
  menuBtn.addEventListener('click', () => {
    const opening = drawer.hidden;
    drawer.hidden = !opening;
    menuBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
  });
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => closeDrawer(false)));
  document.addEventListener('click', (e) => {
    if (drawer.hidden) return;
    if (!drawer.contains(e.target) && !menuBtn.contains(e.target)) {
      closeDrawer(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) closeDrawer(true);
  });
}

/* ---------- 3. LAYERED CURSOR-TRAIL REVEAL (SOURCE-MESH TORCH) ---------- */
(function initMeshTrail() {
  const layer = document.getElementById('mesh-reveal-layer');
  const glow = document.getElementById('glass-cursor-glow');
  if (!layer || REDUCED_MOTION) return;

  const isCalm = document.body.dataset.canvasMode === 'calm';
  const stamps = [];
  let raf = 0;
  let lastX = -999;
  let lastY = -999;

  function render() {
    raf = 0;
    for (let i = stamps.length - 1; i >= 0; i--) {
      stamps[i].alpha *= stamps[i].decay;
      stamps[i].r += stamps[i].grow;
      if (stamps[i].alpha < 0.025) stamps.splice(i, 1);
    }
    if (!stamps.length) {
      layer.classList.remove('is-active');
      layer.style.maskImage = 'none';
      layer.style.webkitMaskImage = 'none';
      return;
    }
    const mask = stamps
      .map((s) => {
        const a = Math.min(1, s.alpha).toFixed(3);
        const r = Math.round(s.r);
        const inner = Math.round(r * 0.36);
        return `radial-gradient(${r}px ${r}px at ${Math.round(s.x)}px ${Math.round(s.y)}px, rgba(0,0,0,${a}) ${inner}px, rgba(0,0,0,0) ${r}px)`;
      })
      .join(', ');
    layer.style.maskImage = mask;
    layer.style.webkitMaskImage = mask;
    layer.classList.add('is-active');
    raf = requestAnimationFrame(render);
  }

  function push(x, y, r, alpha, decay, grow) {
    stamps.unshift({ x, y, r, alpha, decay, grow });
    if (stamps.length > 15) stamps.pop();
    if (!raf) raf = requestAnimationFrame(render);
  }

  if (IS_FINE_POINTER) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        if (glow) {
          glow.style.left = `${e.clientX}px`;
          glow.style.top = `${e.clientY}px`;
          glow.classList.add('is-active');
        }
        if (Math.hypot(e.clientX - lastX, e.clientY - lastY) >= 10 || stamps.length === 0) {
          push(e.clientX, e.clientY, isCalm ? 128 : 158, isCalm ? 0.55 : 0.98, 0.91, 0.7);
          lastX = e.clientX;
          lastY = e.clientY;
        }
      },
      { passive: true }
    );
    window.addEventListener('pointerleave', () => {
      if (glow) glow.classList.remove('is-active');
    });
  } else {
    window.addEventListener(
      'touchstart',
      (e) => {
        const t = e.touches[0];
        if (!t) return;
        push(t.clientX, t.clientY, 64, isCalm ? 0.45 : 0.96, 0.93, 6.8);
      },
      { passive: true }
    );
  }
})();

/* ---------- 4. LIVING-GLASS BUTTONS (CURSOR RIM + MAGNETIC + FIELD REACTION) & TILT ---------- */
let fieldApi = null;

document.querySelectorAll('.btn, .copy-email-btn').forEach((el) => {
  const isMagnetic = el.hasAttribute('data-magnetic');
  const isFieldBtn = el.hasAttribute('data-field-btn');

  if (IS_FINE_POINTER && !REDUCED_MOTION) {
    el.addEventListener('pointerenter', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--bx', `${(e.clientX - r.left).toFixed(1)}px`);
      el.style.setProperty('--by', `${(e.clientY - r.top).toFixed(1)}px`);
      if (isFieldBtn && fieldApi && typeof fieldApi.setButtonFocus === 'function') {
        fieldApi.setButtonFocus(r.left + r.width / 2, r.top + r.height / 2, el.classList.contains('btn-primary') ? 1.0 : 0.72);
      }
    });

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const lx = e.clientX - r.left;
      const ly = e.clientY - r.top;
      el.style.setProperty('--bx', `${lx.toFixed(1)}px`);
      el.style.setProperty('--by', `${ly.toFixed(1)}px`);

      if (isMagnetic) {
        const nx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const ny = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        el.style.setProperty('--mag-x', `${(nx * 5.5).toFixed(2)}px`);
        el.style.setProperty('--mag-y', `${(ny * 3.6).toFixed(2)}px`);
        el.style.setProperty('--inner-x', `${(nx * 2.4).toFixed(2)}px`);
        el.style.setProperty('--inner-y', `${(ny * 1.6).toFixed(2)}px`);
      }

      if (isFieldBtn && fieldApi && typeof fieldApi.setButtonFocus === 'function') {
        fieldApi.setButtonFocus(e.clientX, e.clientY, el.classList.contains('btn-primary') ? 1.05 : 0.75);
      }
    });

    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--bx', '50%');
      el.style.setProperty('--by', '0%');
      if (isMagnetic) {
        el.style.setProperty('--mag-x', '0px');
        el.style.setProperty('--mag-y', '0px');
        el.style.setProperty('--inner-x', '0px');
        el.style.setProperty('--inner-y', '0px');
      }
      if (isFieldBtn && fieldApi && typeof fieldApi.clearButtonFocus === 'function') {
        fieldApi.clearButtonFocus();
      }
    });
  }

  if (isFieldBtn) {
    el.addEventListener('click', (e) => {
      if (fieldApi && typeof fieldApi.pulseButton === 'function') {
        const r = el.getBoundingClientRect();
        const cx = e.clientX || r.left + r.width / 2;
        const cy = e.clientY || r.top + r.height / 2;
        fieldApi.pulseButton(cx, cy);
      }
    });
  }
});

if (IS_FINE_POINTER && !REDUCED_MOTION) {
  document.querySelectorAll('.glass-pane--interactive').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      if (el.hasAttribute('data-tilt')) {
        el.style.transform = `perspective(1000px) rotateX(${((0.5 - py) * 4).toFixed(2)}deg) rotateY(${((px - 0.5) * 4).toFixed(2)}deg) translateY(-2px)`;
      }
    });
    el.addEventListener('pointerleave', () => {
      if (el.hasAttribute('data-tilt')) el.style.transform = '';
    });
  });
}

/* ---------- 4B. CONTACT COPY-EMAIL AFFORDANCE ---------- */
const copyEmailBtn = document.getElementById('copy-email-btn');
const copyEmailStatus = document.getElementById('copy-email-status');

if (copyEmailBtn) {
  let copyTimer = 0;
  copyEmailBtn.addEventListener('click', async () => {
    const address = copyEmailBtn.dataset.copyEmail || 'hello@xniperbuilds.com';
    let ok = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(address);
        ok = true;
      } catch (_) {}
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = address;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (_) {}
    }

    const label = copyEmailBtn.querySelector('.copy-label');
    copyEmailBtn.classList.add('is-copied');
    if (label) label.textContent = ok ? 'Copied' : 'Selected';
    if (copyEmailStatus) {
      copyEmailStatus.textContent = ok ? `Copied ${address} to clipboard.` : `Address ready: ${address}`;
    }
    clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copyEmailBtn.classList.remove('is-copied');
      if (label) label.textContent = 'Copy';
      if (copyEmailStatus) copyEmailStatus.textContent = '';
    }, 2200);
  });
}

/* ---------- 5. IDEA -> LAUNCH BLUEPRINT INTERACTIVE STATIONS (HOMEPAGE) ---------- */
const bpTitle = document.getElementById('bp-detail-title');
const bpDesc = document.getElementById('bp-detail-desc');
const bpSpecs = document.getElementById('bp-detail-specs');
const bpCta = document.getElementById('bp-detail-cta');

function selectBlueprintStage(stageKey, triggerPulse = false) {
  const data = BLUEPRINT_STAGES[stageKey];
  if (!data) return;
  document.querySelectorAll('.bp-step-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.stage === stageKey ? 'true' : 'false');
  });
  if (bpTitle) bpTitle.textContent = data.title;
  if (bpDesc) bpDesc.textContent = data.desc;
  if (bpSpecs) {
    bpSpecs.innerHTML = data.specs.map((s) => `<span>${s}</span>`).join('');
  }
  if (bpCta) {
    bpCta.href = data.ctaHref;
    const label = bpCta.querySelector('.btn-label') || bpCta.querySelector('.btn-inner');
    if (label) label.textContent = data.ctaLabel;
  }
  if (triggerPulse && fieldApi && typeof fieldApi.pulseHorizon === 'function') {
    fieldApi.pulseHorizon();
  }
}

document.querySelectorAll('.bp-step-btn').forEach((btn) => {
  btn.addEventListener('click', () => selectBlueprintStage(btn.dataset.stage, true));
  btn.addEventListener('mouseenter', () => {
    if (IS_FINE_POINTER) selectBlueprintStage(btn.dataset.stage, false);
  });
});

/* ---------- 6. LIVING FIELD PHASE SYNC + SHAPE CONTROLS (HOMEPAGE) ---------- */
const phaseLabel = document.getElementById('live-phase-label');
const phaseTickBtns = document.querySelectorAll('.phase-tick-btn');
const morphBtns = document.querySelectorAll('.morph-btn');

function highlightPhase(idx) {
  const safeIdx = Math.max(0, Math.min(4, idx));
  if (phaseLabel) phaseLabel.textContent = PHASE_NAMES[safeIdx];
  phaseTickBtns.forEach((b, i) => b.setAttribute('aria-current', i === safeIdx ? 'true' : 'false'));
  morphBtns.forEach((b, i) => b.setAttribute('aria-pressed', i === safeIdx ? 'true' : 'false'));
}

morphBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.morph || 0);
    highlightPhase(idx);
    if (fieldApi) fieldApi.setPreviewFormation(idx);
  });
});

phaseTickBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.phase || 0);
    const target = document.getElementById(CHAPTER_IDS[idx]);
    if (target) target.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  });
});

/* ---------- 7. ACCESSIBLE MODAL DIALOGS (QUOTE / DEMO / ORDER) ---------- */
let activeModal = null;
let lastModalTrigger = null;

function openModal(modalId, triggerEl) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  lastModalTrigger = triggerEl || document.activeElement;
  activeModal = modal;
  modal.hidden = false;
  modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  const focusTarget = modal.querySelector('input:not([type="hidden"]):not([tabindex="-1"]), textarea, button');
  if (focusTarget) {
    window.setTimeout(() => focusTarget.focus(), 50);
  }
}

function closeModal() {
  if (!activeModal) return;
  activeModal.classList.remove('is-open');
  activeModal.hidden = true;
  document.body.style.overflow = '';
  const prev = lastModalTrigger;
  activeModal = null;
  lastModalTrigger = null;
  if (prev && typeof prev.focus === 'function') {
    prev.focus();
  }
}

document.querySelectorAll('[data-open-modal]').forEach((trigger) => {
  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    openModal(trigger.dataset.openModal, trigger);
  });
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', closeModal);
});

document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeModal) {
    closeModal();
  }
});

/* ---------- 8. GITHUB LATEST RELEASE VERSION + FILE SIZE DECORATOR ---------- */
(function decorateDownloads() {
  const notes = document.querySelectorAll('[data-dl]');
  if (!notes.length || !window.fetch) return;

  const byRepo = {};
  notes.forEach((el) => {
    const repo = el.getAttribute('data-dl');
    if (!repo) return;
    (byRepo[repo] = byRepo[repo] || []).push(el);
  });

  const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

  Object.keys(byRepo).forEach((repo) => {
    fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((rel) => {
        byRepo[repo].forEach((el) => {
          const sel = el.getAttribute('data-dl-note');
          const note = sel ? document.querySelector(sel) : null;
          if (!note) return;
          const name = el.getAttribute('data-dl-file') || '';
          const asset = (rel.assets || []).filter((a) => a.name === name)[0];
          note.textContent = (rel.tag_name || '') + (asset ? ` · ${mb(asset.size)}` : '');
        });
      })
      .catch(() => {
        /* Plain release link works without live decoration. */
      });
  });
})();

/* ---------- 9. LAZY-LOAD CONTINUOUS LIVING WEBGL2 FIELD ---------- */
const fieldStage = document.getElementById('living-stage');
const fieldCanvas = document.getElementById('living-field-canvas');

function showFieldFallback(reason) {
  if (fieldStage) {
    fieldStage.classList.add('is-fallback');
  }
  if (reason) {
    console.warn('[LivingField] Static fallback activated:', reason);
  }
}

if (fieldCanvas) {
  const canvasMode = document.body.dataset.canvasMode || 'home';
  const bootField = () => {
    import('./canvas.js')
      .then(({ initLivingField }) => {
        fieldApi = initLivingField({
          canvas: fieldCanvas,
          mode: canvasMode,
          sectionIds: canvasMode === 'home' ? CHAPTER_IDS : [],
          onPhaseChange: canvasMode === 'home' ? highlightPhase : undefined,
          onFallback: showFieldFallback,
        });
        if (!fieldApi) {
          showFieldFallback();
        }
      })
      .catch((err) => {
        console.warn('[LivingField] Failed to initialize WebGL field; showing static fallback.', err);
        showFieldFallback();
      });
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(bootField, { timeout: 220 });
  } else {
    requestAnimationFrame(bootField);
  }
}
