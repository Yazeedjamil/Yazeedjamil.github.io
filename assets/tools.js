/* Tool pages - motion and interaction. No library, hand-written.
   Same rules as the portfolio's MOTION LAYER: everything that starts hidden is
   scoped under html.motion (added here), so the page reads fully without JS. */
(function () {
  var root = document.documentElement;
  root.classList.add('motion');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  /* intro: rAF does not fire in a hidden tab, so back it up */
  function play() { root.classList.add('intro'); }
  requestAnimationFrame(function () { requestAnimationFrame(play); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) play(); });
  window.addEventListener('load', function () { setTimeout(play, 50); });
  setTimeout(play, 2500);

  /* ---------- scroll reveal (only observed elements were hidden) ---------- */
  var revealEls = document.querySelectorAll('.reveal, .tool-card, .tp-rev');
  if (hasIO) {
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
    }, { threshold: 0.08 });
    revealEls.forEach(function (el) { obs.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }
  document.querySelectorAll('.tools-grid, .tp-gal, .sw-grid').forEach(function (g) {
    Array.prototype.forEach.call(g.children, function (el, i) { el.style.setProperty('--i', i % 3); });
  });
  if (hasIO) {
    var secObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('in-view'); });
    }, { threshold: 0.04 });
    document.querySelectorAll('.page').forEach(function (el) { secObs.observe(el); });
  } else {
    document.querySelectorAll('.page').forEach(function (el) { el.classList.add('in-view'); });
  }

  /* ---------- card thumbnails: cross-fade through the frames + soft tilt ---------- */
  document.querySelectorAll('.tool-thumb[data-frames]').forEach(function (th) {
    var frs = th.querySelectorAll('.fr'), dots = th.querySelectorAll('.fr-dots i');
    var card = th.closest('.tool-card'), k = 0, iv = null, to = null;
    th.setAttribute('data-frame', '0');
    function show(n) {
      k = n % frs.length;
      for (var i = 0; i < frs.length; i++) {
        frs[i].classList.toggle('on', i === k);
        if (dots[i]) dots[i].classList.toggle('on', i === k);
      }
      th.setAttribute('data-frame', String(k));
    }
    function start() {
      if (frs.length < 2) return;
      clearTimeout(to); clearInterval(iv);
      to = setTimeout(function () { show(k + 1); }, 160);
      iv = setInterval(function () { show(k + 1); }, 1500);
    }
    function stop() {
      clearTimeout(to); clearInterval(iv); show(0);
      th.style.transform = '';
    }
    card.addEventListener('mouseenter', start);
    card.addEventListener('mouseleave', stop);
    card.addEventListener('focus', start);
    card.addEventListener('blur', stop);
    if (!reduced) {
      card.addEventListener('mousemove', function (e) {
        var r = th.getBoundingClientRect();
        var x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
        var y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
        th.style.transform = 'perspective(900px) rotateX(' + (-y * 5).toFixed(2) + 'deg) rotateY(' + (x * 7).toFixed(2) + 'deg)';
      });
    }
  });

  /* ---------- image lightbox (the portfolio's) ---------- */
  var lb = document.getElementById('lightbox');
  window.openLightbox = function (src) {
    if (!lb) return;
    document.getElementById('lightbox-img').src = src;
    lb.classList.add('active');
    document.body.style.overflow = 'hidden';
  };
  window.closeLightbox = function () {
    if (!lb) return;
    lb.classList.remove('active');
    document.body.style.overflow = '';
  };
  document.addEventListener('click', function (e) {
    var z = e.target.closest('[data-zoom]');
    if (z) {
      e.preventDefault(); e.stopPropagation();
      var img = z.querySelector('img');
      window.openLightbox(z.getAttribute('data-zoom') || (img && img.src));
    }
  });

  /* ---------- SSI plan preview: hover a room, toggle the layers ---------- */
  document.querySelectorAll('.feat-plan').forEach(function (fp) {
    var svg = fp.querySelector('.plan-svg'), lab = fp.querySelector('.plan-label-room');
    var hint = fp.querySelector('.plan-label-hint'), idle = lab.innerHTML, last = null;
    function setRoom(el) {
      if (last) last.classList.remove('hl');
      last = el;
      if (!el) { lab.innerHTML = idle; return; }
      el.classList.add('hl');
      var k = el.getAttribute('data-k');
      var what = k === 'cond' ? 'conditioned' : (k === 'uncond' ? 'unconditioned' : 'not zoned');
      lab.textContent = el.getAttribute('data-n');
      var s = document.createElement('small');
      s.textContent = el.getAttribute('data-a') + ' m² · ' + what;
      lab.appendChild(s);
    }
    svg.addEventListener('mouseover', function (e) { var sp = e.target.closest('.sp'); if (sp) setRoom(sp); });
    svg.addEventListener('mouseleave', function () { setRoom(null); });
    svg.addEventListener('click', function (e) { var sp = e.target.closest('.sp'); setRoom(sp || null); });
    fp.querySelectorAll('.plan-tog').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        svg.classList.toggle('off-' + b.getAttribute('data-l'), !on);
      });
    });
    /* rooms fade in west to east */
    var box = svg.viewBox.baseVal, w = box.width || 1;
    svg.querySelectorAll('.sp').forEach(function (sp) {
      var cx = parseFloat(sp.getAttribute('data-x')) || 0;
      sp.style.setProperty('--d', Math.round((cx / w) * 700) + 'ms');
    });
    if (hasIO) {
      var po = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { svg.classList.add('drawn'); po.disconnect(); } });
      }, { threshold: 0.15 });
      po.observe(svg);
    } else svg.classList.add('drawn');
    if (hint) hint.textContent = ('ontouchstart' in window) ? 'Tap a room' : 'Hover a room';
  });

  /* ---------- building floors: isometric stack, floor by floor ---------- */
  document.querySelectorAll('canvas.feat-iso').forEach(function (cv) {
    var ring = JSON.parse(cv.getAttribute('data-ring'));
    var N = parseInt(cv.getAttribute('data-floors'), 10) || 8;
    var H = 3.2, ctx = cv.getContext('2d'), t0 = null, done = false, running = false;
    var DUR = 520, GAP = 230;
    var cx = 0, cy = 0;
    ring.forEach(function (p) { cx += p[0]; cy += p[1]; });
    cx /= ring.length; cy /= ring.length;
    var c30 = Math.cos(Math.PI / 6), s30 = Math.sin(Math.PI / 6);
    function iso(x, y, z) { var X = x - cx, Y = y - cy; return [(X - Y) * c30, (X + Y) * s30 - z]; }
    var W, Hh, sc, ox, oy;
    function size() {
      var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      W = Math.max(10, r.width); Hh = Math.max(10, r.height);
      cv.width = Math.round(W * d); cv.height = Math.round(Hh * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      var mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
      ring.forEach(function (p) {
        [0, N * H].forEach(function (z) {
          var q = iso(p[0], p[1], z);
          mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]);
        });
      });
      sc = Math.min((W - 70) / (mxx - mnx), (Hh - 40) / (mxy - mny));
      ox = 22 - mnx * sc; oy = 20 - mny * sc + ((Hh - 40) - (mxy - mny) * sc) / 2;
    }
    function P(x, y, z) { var q = iso(x, y, z); return [ox + q[0] * sc, oy + q[1] * sc]; }
    var orient = 1;
    function setOrient() {
      var a = 0;
      for (var j = 0; j < ring.length; j++) { var A = iso(ring[j][0], ring[j][1], 0), B = iso(ring[(j + 1) % ring.length][0], ring[(j + 1) % ring.length][1], 0); a += A[0] * B[1] - B[0] * A[1]; }
      orient = a >= 0 ? 1 : -1;
    }
    setOrient();
    function path(z) {
      ctx.beginPath();
      ring.forEach(function (p, i) { var q = P(p[0], p[1], z); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.closePath();
    }
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function slab(i, a, lift) {
      var z = i * H + lift, th = 0.35;
      ctx.globalAlpha = a;
      /* walls of the storey: faces of the ring between z and z+H-th, only those facing the viewer */
      var faces = [];
      for (var j = 0; j < ring.length; j++) {
        var p = ring[j], q = ring[(j + 1) % ring.length];
        var A = P(p[0], p[1], z), B = P(q[0], q[1], z);
        var nx = (B[1] - A[1]) * orient, ny = -(B[0] - A[0]) * orient;
        if (ny <= 0) continue;
        faces.push([p, q, A, B, nx / (Math.hypot(nx, ny) || 1), (A[1] + B[1]) / 2]);
      }
      faces.sort(function (a, b) { return a[5] - b[5]; });
      faces.forEach(function (f) {
        var p = f[0], q = f[1], A = f[2], B = f[3];
        var C = P(q[0], q[1], z + H - th), D = P(p[0], p[1], z + H - th);
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath();
        ctx.fillStyle = f[4] > 0 ? '#E4E1DC' : '#D3CFC8';
        ctx.fill();
        ctx.strokeStyle = 'rgba(153,152,150,0.25)'; ctx.lineWidth = 0.5; ctx.stroke();
        /* window band */
        ctx.strokeStyle = 'rgba(74,127,181,0.45)'; ctx.lineWidth = 1;
        var m1 = P(p[0], p[1], z + 1.2), m2 = P(q[0], q[1], z + 1.2);
        ctx.beginPath(); ctx.moveTo(m1[0], m1[1]); ctx.lineTo(m2[0], m2[1]); ctx.stroke();
      });
      /* slab top */
      path(z + H - th);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.strokeStyle = '#999896'; ctx.lineWidth = 0.8; ctx.stroke();
      /* label */
      var rx = -1e9, ry = 0;
      ring.forEach(function (p) { var q = P(p[0], p[1], z + H / 2); if (q[0] > rx) { rx = q[0]; ry = q[1]; } });
      ctx.fillStyle = '#999896'; ctx.font = '500 8px Montserrat, Arial, sans-serif';
      ctx.fillText('L' + (i + 1 < 10 ? '0' : '') + (i + 1), rx + 8, ry + 3);
      ctx.globalAlpha = 1;
    }
    function ghost() {
      ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(153,152,150,0.35)'; ctx.lineWidth = 0.7;
      for (var i = 0; i <= N; i++) { path(i * H); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    function frame(t) {
      ctx.clearRect(0, 0, W, Hh);
      ghost();
      var all = true;
      for (var i = 0; i < N; i++) {
        var u = Math.max(0, Math.min(1, (t - i * GAP) / DUR));
        if (u < 1) all = false;
        if (u <= 0) continue;
        var e = ease(u);
        slab(i, e, (1 - e) * H * 2.2);
      }
      return all;
    }
    function tick(ts) {
      if (t0 === null) t0 = ts;
      if (frame(ts - t0)) { running = false; done = true; cv.setAttribute('data-drawn', 'all'); return; }
      requestAnimationFrame(tick);
    }
    function run() {
      if (running) return;
      if (reduced || document.hidden) { frame(1e9); done = true; cv.setAttribute('data-drawn', 'all'); return; }
      running = true; t0 = null; requestAnimationFrame(tick);
      /* hidden-tab safety: finish without rAF */
      setTimeout(function () { if (running && t0 === null) { running = false; frame(1e9); cv.setAttribute('data-drawn', 'all'); } }, N * GAP + DUR + 800);
    }
    size(); frame(0); cv.setAttribute('data-drawn', 'ghost');
    window.addEventListener('resize', function () { size(); frame(done ? 1e9 : 0); });
    if (hasIO) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { run(); io.disconnect(); } });
      }, { threshold: 0.3 });
      io.observe(cv);
    } else run();
    var rp = cv.parentNode.querySelector('.iso-replay');
    if (rp) rp.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); done = false; running = false; run(); });
  });

})();

/* Escape closes the image lightbox */
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && window.closeLightbox) window.closeLightbox();
});
