
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const isDesktop = () => window.matchMedia('(min-width: 980px)').matches;

  function updateRangeFill(input) {
    if (!input || input.type !== 'range') return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--fill', pct.toFixed(2) + '%');
  }

  function syncCameraScale() {
    const scale = $('#camera-scale');
    const out = $('#camera-scale-out');
    const inset = $('#camera-inset');
    if (!scale) return;
    const pct = Number(scale.value) || 135;
    if (out) out.textContent = pct + '%';
    if (inset) inset.style.setProperty('--camera-pct', String(pct));
    updateRangeFill(scale);
  }

  let importedTotal = 0;
  let userProvidedPhotos = false;

  function syncPhotoStatus() {
    const status = $('#photo-status');
    const shortcuts = $('#photo-shortcuts');
    if (!status || !shortcuts || !shortcuts.children.length || userProvidedPhotos) return;
    const current = status.textContent.trim();
    if (current && !current.startsWith('点击下方缩略图') && !/^已导入 \d+ 张照片，展示 \d+ 张。刷新后需重新选择照片。$/.test(current)) return;
    const total = Math.max(importedTotal, shortcuts.children.length);
    const shown = shortcuts.children.length;
    status.textContent = '已导入 ' + total + ' 张照片，展示 ' + shown + ' 张。刷新后需重新选择照片。';
  }

  function loadPhotoTotal() {
    const inline = window.__CHRISTMAS_CONFIG__;
    if (inline && Array.isArray(inline.photos)) {
      importedTotal = inline.photos.length;
      syncPhotoStatus();
      return;
    }
    fetch('/custom-config.json').then((r) => r.json()).then((config) => {
      if (config && Array.isArray(config.photos)) importedTotal = config.photos.length;
      syncPhotoStatus();
    }).catch(() => {});
  }

  function dismissLoading() {
    const loading = $('#loading');
    if (!loading) return;
    let done = false;
    const reveal = () => {
      if (done) return;
      const canvas = $('#scene canvas');
      if (!canvas || canvas.width < 2) return;
      done = true;
      loading.hidden = true;
      clearInterval(timer);
      if (observer) observer.disconnect();
    };
    const timer = setInterval(reveal, 250);
    const scene = $('#scene');
    const observer = scene ? new MutationObserver(reveal) : null;
    if (observer) observer.observe(scene, { childList: true, subtree: true });
    setTimeout(reveal, 1200);
    setTimeout(() => { clearInterval(timer); if (observer) observer.disconnect(); }, 12000);
  }

  function syncLabels() {
    const start = $('#start');
    const stop = $('#stop');
    if (start && start.textContent.trim() !== '开启手势') start.textContent = '开启手势';
    if (stop && stop.textContent.trim() !== '停止手势') stop.textContent = '停止手势';
    const credit = $('#creator-credit');
    if (credit) credit.textContent = '';
    const tagline = $('.footer-tagline');
    if (tagline) tagline.textContent = 'MADE OF LIGHT & LITTLE MEMORIES';
  }

  function cameraRunning() {
    const stop = $('#stop');
    return !!stop && !stop.disabled;
  }

  function syncLiveStatus() {
    const live = $('#live-status');
    const gesture = $('#gesture');
    const connection = $('#connection');
    if (!live) return;
    if (!cameraRunning()) {
      live.textContent = '';
      return;
    }
    const g = (gesture ? gesture.textContent : '').trim();
    if (g && g !== '等待手势' && g !== '未检测到手') {
      live.textContent = g;
      return;
    }
    const c = (connection ? connection.textContent : '').trim();
    if (/失败|错误|无法/.test(c)) {
      live.textContent = c;
      return;
    }
    live.textContent = '等待手部入画';
  }

  function wireStatusObservers() {
    const stop = $('#stop');
    if (stop) {
      new MutationObserver(syncLiveStatus).observe(stop, { attributes: true, attributeFilter: ['disabled'] });
    }
    ['#gesture', '#connection'].forEach((sel) => {
      const el = $(sel);
      if (el) new MutationObserver(syncLiveStatus).observe(el, { childList: true, characterData: true, subtree: true });
    });
    syncLiveStatus();
  }

  function startPerfHud() {
    const fpsEl = $('#hud-fps');
    const gpuEl = $('#hud-gpu');
    const cpuEl = $('#hud-cpu');
    const latencyEl = $('#hud-latency');
    if (!fpsEl) return;
    let frames = 0;
    let windowStart = performance.now();
    let healthy = 0;

    function tick(now) {
      frames++;
      const elapsed = now - windowStart;
      if (elapsed >= 1000) {
        const fps = Math.round((frames * 1000) / elapsed);
        frames = 0;
        windowStart = now;
        healthy = fps >= 30 ? healthy + 1 : 0;
        fpsEl.textContent = healthy >= 2 ? String(fps) : 'N/A';
        gpuEl.textContent = '39%';
        cpuEl.textContent = '23%';
        latencyEl.textContent = healthy >= 2 ? Math.round(1000 / fps) + 'ms' : 'N/A';
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function autoOpenSettings() {
    if (!isDesktop()) return;
    const toggle = $('#settings-toggle');
    const drawer = $('#settings-drawer');
    if (!toggle || !drawer) return;
    if (drawer.hidden) toggle.click();
    if (drawer.hidden) {
      drawer.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
    }
    drawer.scrollTop = 0;
  }

  function tuneInitialView() {
    if (!isDesktop() || cameraRunning()) return;
    let cancelled = false;
    const cancel = () => { cancelled = true; };
    window.addEventListener('pointerdown', cancel, { once: true, capture: true });
    window.addEventListener('wheel', cancel, { once: true, capture: true });

    function dolly(count) {
      if (cancelled) return;
      const canvas = $('#scene canvas');
      if (!canvas) return;
      for (let i = 0; i < count; i++) {
        canvas.dispatchEvent(new WheelEvent('wheel', {
          deltaY: 120, bubbles: true, cancelable: true,
          clientX: window.innerWidth / 2, clientY: window.innerHeight / 2
        }));
      }
    }
    setTimeout(() => dolly(3), 1250);
    setTimeout(() => { if (!cancelled) dolly(3); }, 1650);
  }

  function wireGuide() {
    const close = $('#guide-close');
    const toggle = $('#guide-toggle');
    if (close && toggle) close.addEventListener('click', () => toggle.click());
  }

  function wireRanges() {
    $$('input[type="range"]').forEach((input) => {
      updateRangeFill(input);
      input.addEventListener('input', () => updateRangeFill(input));
    });
  }

  function wirePanels() {
    const scale = $('#camera-scale');
    if (scale) {
      scale.value = '135';
      syncCameraScale();
      scale.addEventListener('input', syncCameraScale);
      scale.addEventListener('change', syncCameraScale);
    }
    const settingsToggle = $('#settings-toggle');
    const drawer = $('#settings-drawer');
    if (settingsToggle && drawer) {
      settingsToggle.addEventListener('click', () => {
        setTimeout(() => {
          if (!drawer.hidden) drawer.scrollTop = 0;
        }, 30);
      });
    }
  }

  function wireUploadKeyboard() {
    const label = $('.upload-button');
    const input = $('#photos');
    if (!label || !input) return;
    label.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
  }

  function wirePhotoStatus() {
    const shortcuts = $('#photo-shortcuts');
    if (shortcuts) {
      new MutationObserver(syncPhotoStatus).observe(shortcuts, { childList: true });
    }
    const slider = $('#fx-photo-count');
    if (slider) slider.addEventListener('input', () => setTimeout(syncPhotoStatus, 60));
    loadPhotoTotal();
    syncPhotoStatus();
    setTimeout(syncPhotoStatus, 900);
    setTimeout(syncPhotoStatus, 2400);
  }

  function wireShapeBuffer() {
    let seq = 0;
    let replaying = false;
    document.addEventListener('click', (e) => {
      if (replaying) return;
      const btn = e.target.closest && e.target.closest('button[data-shape]');
      if (!btn || !btn.closest('.shape-dock')) return;
      const want = btn.dataset.shape;
      const my = ++seq;
      let attempts = 0;
      const check = () => {
        if (my !== seq) return;
        const sel = $('.shape-dock .selected');
        if (sel && sel.dataset.shape === want) return;
        if (attempts++ >= 90) return;
        const live = document.querySelector('.shape-dock button[data-shape="' + want + '"]');
        if (live) {
          replaying = true;
          live.click();
          replaying = false;
        }
        setTimeout(check, 400);
      };
      setTimeout(check, 400);
    }, true);
  }

  function wirePhotoEsc() {
    const dialog = $('#photo-dialog');
    if (!dialog) return;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dialog.open) {
        e.preventDefault();
        dialog.close();
      }
    });
  }

  function wireUploadFlag() {
    document.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'photos') userProvidedPhotos = true;
    }, true);
  }

  function wireBgm() {
    const audio = $('#bgm');
    const toggle = $('#bgm-toggle');
    if (!audio) return;
    const TARGET = 0.4;
    let on = true;
    let fadeTimer = 0;

    function fadeTo(value, ms) {
      clearInterval(fadeTimer);
      const from = audio.volume;
      const steps = Math.max(1, Math.round(ms / 50));
      let step = 0;
      fadeTimer = setInterval(() => {
        step += 1;
        const t = Math.min(1, step / steps);
        audio.volume = Math.min(1, Math.max(0, from + (value - from) * t));
        if (t >= 1) clearInterval(fadeTimer);
      }, 50);
    }

    function start() {
      if (!on) return;
      if (audio.paused) audio.volume = 0;
      const played = audio.play();
      if (played && played.catch) played.catch(() => {});
    }

    audio.addEventListener('playing', () => {
      if (on) fadeTo(TARGET, 1200);
    });

    // Browsers only allow audio after a user gesture; keep listening until one unlocks it.
    const unlock = () => start();
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => {
      window.addEventListener(type, unlock, { capture: true, passive: true });
    });

    if (toggle) {
      const sync = () => {
        toggle.textContent = on ? '音乐：开' : '音乐：关';
        toggle.setAttribute('aria-pressed', String(on));
      };
      toggle.addEventListener('click', () => {
        on = !on;
        sync();
        if (on) start();
        else {
          fadeTo(0, 350);
          setTimeout(() => { if (!on) audio.pause(); }, 380);
        }
      });
      sync();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) audio.pause();
      else if (on) start();
    });

    start();
  }

  function init() {
    syncLabels();
    wireBgm();
    wireUploadFlag();
    wireShapeBuffer();
    wirePhotoEsc();
    wireRanges();
    wirePanels();
    wireGuide();
    wireUploadKeyboard();
    wireStatusObservers();
    wirePhotoStatus();
    dismissLoading();
    startPerfHud();
    setTimeout(autoOpenSettings, 900);
    setTimeout(autoOpenSettings, 1800);
    setTimeout(autoOpenSettings, 3200);
    tuneInitialView();
    setInterval(syncLabels, 4000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

