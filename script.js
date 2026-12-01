/* Prod. by Mish — small vanilla JS: notches, waveform, tag sound, form. */
(function () {
  'use strict';
  window.__mishReady = true;

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = reduceMQ.matches;
  if (reduceMQ.addEventListener) {
    reduceMQ.addEventListener('change', function (e) { reduced = e.matches; });
  }

  function rand(min, max) { return min + Math.random() * (max - min); }

  /* ---------- Edge notches: subtle random-step glitch ---------- */
  var notches = Array.prototype.slice.call(document.querySelectorAll('.notch'));

  function glitchOnce() {
    if (!reduced && !document.hidden && notches.length) {
      var n = notches[Math.floor(Math.random() * notches.length)];
      var roll = Math.random();
      if (roll < 0.35) {
        n.style.opacity = '0';                                   // blink off
      } else if (roll < 0.7) {
        var dir = n.classList.contains('notch--r') ? 1 : -1;     // slide toward edge
        n.style.transform = 'translateX(' + (dir * rand(0.4, 1.6)).toFixed(2) + 'vw)';
      } else {
        n.style.transform = 'translateY(' + rand(-0.8, 0.8).toFixed(2) + 'vw) scaleY(' + rand(0.4, 1.8).toFixed(2) + ')';
      }
      setTimeout(function () {
        n.style.opacity = '';
        n.style.transform = '';
      }, rand(50, 180));
    }
    setTimeout(glitchOnce, rand(120, 900));
  }
  setTimeout(glitchOnce, 600);

  /* ---------- Waveform: 48 bars ---------- */
  var wave = document.getElementById('wave');
  var BARS = 48;
  var bars = [];
  var seeds = [];

  if (wave) {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < BARS; i++) {
      var b = document.createElement('span');
      b.className = 'wave__bar';
      frag.appendChild(b);
      bars.push(b);
      seeds.push({ a: rand(0.6, 1.6), b: rand(1.2, 2.8), p: rand(0, Math.PI * 2) });
    }
    wave.appendChild(frag);
  }

  // A static, track-like envelope so the shape reads as audio even when still.
  function envelope(i) {
    var x = i / (BARS - 1);
    var hump = Math.sin(Math.PI * x);                 // louder in the middle
    var kick = (i % 8 === 0 || i % 8 === 1) ? 0.25 : 0; // 808 hits
    return 0.25 + 0.5 * hump + kick;
  }

  function drawWave(t) {
    for (var i = 0; i < BARS; i++) {
      var s = seeds[i];
      var mov = 0.55 + 0.25 * Math.sin(t * s.a + s.p) + 0.2 * Math.sin(t * s.b + i * 0.7);
      var v = Math.max(0.06, Math.min(1, envelope(i) * mov * 1.15));
      bars[i].style.setProperty('--s', v.toFixed(3));
    }
  }

  /* Playhead + timecode: a 2:58 "track" that loops, starting at 0:42 */
  var TRACK_LEN = 178;
  var START_AT = 42;
  var playhead = document.getElementById('playhead');
  var timecode = document.getElementById('timecode');
  var playBtn = document.getElementById('play-btn');
  var lastSec = -1;
  var clock = 0;          // seconds of "playback" so far; only advances while playing
  var lastTick = null;
  var playing = !reduced; // reduced motion starts paused; the visitor can still press play

  function fmt(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function drawPlayhead() {
    var pos = (START_AT + clock) % TRACK_LEN;
    if (playhead) playhead.style.setProperty('--p', (pos / TRACK_LEN).toFixed(4));
    var sec = Math.floor(pos);
    if (timecode && sec !== lastSec) {
      timecode.textContent = fmt(sec) + ' / ' + fmt(TRACK_LEN);
      lastSec = sec;
    }
  }

  function setPlaying(on) {
    playing = on;
    lastTick = null;
    if (!playBtn) return;
    playBtn.classList.toggle('is-paused', !on);
    playBtn.setAttribute('aria-label', on ? 'Pause waveform' : 'Play waveform');
  }

  var waveVisible = true;
  var lastDraw = 0;
  function loop(now) {
    var active = playing && waveVisible && !document.hidden;
    if (!active) {
      lastTick = null;
    } else if (now - lastDraw > 70) { // ~14fps, slow and steppy
      if (lastTick !== null) clock += (now - lastTick) / 1000;
      lastTick = now;
      drawWave(2.1 + clock);
      drawPlayhead();
      lastDraw = now;
    }
    requestAnimationFrame(loop);
  }
  if (bars.length) {
    drawWave(2.1); // initial still frame
    drawPlayhead();
    setPlaying(playing);
    if (playBtn) {
      playBtn.addEventListener('click', function () { setPlaying(!playing); });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        waveVisible = entries[0].isIntersecting;
      }).observe(wave);
    }
    requestAnimationFrame(loop);
  }

  /* ---------- Producer tag on "MISH" ---------- */
  var tagBtn = document.getElementById('tag-btn');
  var TAG_SRC = '/assets/tag.mp3';
  var tagAudio = null;

  if (tagBtn) {
    tagBtn.setAttribute('aria-disabled', 'true');
    if (window.fetch) {
      fetch(TAG_SRC, { method: 'HEAD' }).then(function (res) {
        var type = res.headers.get('content-type') || '';
        if (res.ok && type.indexOf('text/html') === -1) {
          tagAudio = new Audio(TAG_SRC);
          tagAudio.preload = 'auto';
          tagBtn.removeAttribute('aria-disabled');
          tagBtn.classList.add('is-ready');
        }
      }).catch(function () { /* no tag yet */ });
    }

    tagBtn.addEventListener('click', function () {
      if (!tagAudio) return;
      try { tagAudio.currentTime = 0; } catch (e) {}
      var p = tagAudio.play();
      if (p && p.catch) p.catch(function () {});
      if (!reduced) {
        tagBtn.classList.remove('is-playing');
        void tagBtn.offsetWidth; // restart animation
        tagBtn.classList.add('is-playing');
      }
    });
    tagBtn.addEventListener('animationend', function () {
      tagBtn.classList.remove('is-playing');
    });
  }

  /* ---------- Logo intro + 808 pulse ---------- */
  var logo = document.querySelector('.logo');
  var mishSpan = tagBtn && tagBtn.querySelector('span');
  var headerVisible = true;

  function goLive() {
    if (!logo || logo.classList.contains('is-live')) return;
    logo.classList.remove('is-tuning');
    logo.classList.add('is-live');
    scheduleKick(0);
  }

  // Trap-ish kick pattern at 140 BPM (in beats), looping every 8 beats.
  var BEAT = 60000 / 140;
  var PATTERN = [0, 2.5, 4, 7, 7.5];
  var step = 0;
  function scheduleKick(delay) {
    setTimeout(function () {
      if (!reduced && !document.hidden && headerVisible && mishSpan &&
          !tagBtn.classList.contains('is-playing')) {
        mishSpan.classList.remove('kick');
        void mishSpan.offsetWidth;
        mishSpan.classList.add('kick');
      }
      var cur = PATTERN[step];
      step = (step + 1) % PATTERN.length;
      var next = step === 0 ? PATTERN[0] + 8 : PATTERN[step];
      scheduleKick((next - cur) * BEAT);
    }, delay);
  }

  if (mishSpan) {
    mishSpan.addEventListener('animationend', function (e) {
      if (e.animationName === 'mish-tune') goLive();
      if (e.animationName === 'kick') mishSpan.classList.remove('kick');
    });
  }
  if (logo) {
    if (reduced) {
      goLive();
    } else {
      var started = false;
      var start = function () {
        if (started) return;
        started = true;
        logo.classList.add('is-tuning');
        setTimeout(goLive, 2500); // safety net if animationend never fires
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
      setTimeout(start, 1200); // don't wait forever on slow fonts
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        headerVisible = entries[0].isIntersecting;
      }).observe(logo);
    }
  }

  /* ---------- Big links scan in on scroll ---------- */
  var linkList = document.querySelector('.biglinks');
  if (linkList) {
    if (reduced || !('IntersectionObserver' in window)) {
      linkList.classList.add('is-in');
    } else {
      var linkObs = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          linkList.classList.add('is-in');
          linkObs.disconnect();
        }
      }, { threshold: 0.35 });
      linkObs.observe(linkList);
    }
  }

  /* ---------- Netlify form: submit in place, show thank-you ---------- */
  var form = document.getElementById('signup-form');
  var status = document.getElementById('signup-status');

  if (form && window.fetch && window.URLSearchParams) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }

      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      status.textContent = 'Sending…';

      var body = new URLSearchParams(new FormData(form)).toString();
      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
      }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        form.classList.add('is-done');
        status.textContent = "You're in. You'll hear it first.";
        status.setAttribute('tabindex', '-1');
        status.focus();
      }).catch(function () {
        status.textContent = 'Signal lost. Try again in a second.';
        btn.disabled = false;
      });
    });
  }

  // No-JS fallback lands back on /?subscribed=1
  if (form && /[?&]subscribed=1/.test(location.search)) {
    form.classList.add('is-done');
    status.textContent = "You're in. You'll hear it first.";
  }
})();
