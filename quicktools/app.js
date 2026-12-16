// Quick Tools remote - the phone runs one of a PC's saved export sets (PLAN Section 38; PLAN 40.24 item 107, backend\client-contract.md
// "Remote export from a phone"). The phone names a PC and a set; the PC runs that set exactly as a scheduled run of it. Nothing else goes
// from the phone: no model, sheet, profile, path or setting (PLAN 40.24 item 142: a folder chosen for one run goes as the id the PC gave it and folder names). The page talks to the Quick Tools server only (config.js, fetch POST
// text/plain JSON - no CORS preflight); each email's session comes from the 6-digit code and is kept in this browser's storage (the token
// only). DOM built with createElement / textContent - no innerHTML anywhere. Words: few, no advice; the PC's own words shown as sent.
(function () {
  'use strict';

  var CFG = window.QT_CONFIG || { exec: '', version: '' };
  // Gate B 7: every key this page keeps starts qt_ - the origin (Yazeedjamil.github.io) also serves other pages.
  var STORE_SESSIONS = 'qt_remote_sessions', STORE_THEME = 'qt_remote_theme';
  var POLL_MS = 4000;
  var main = document.getElementById('main');

  // ---- small helpers -----------------------------------------------------------------------------------------

  // h('div', {cls: 'x', on: {click: f}}, child, 'text', [more]) - text always goes in as a text node.
  function h(tag, attrs) {
    var n = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === undefined || v === null || v === false) return;
      if (k === 'cls') n.className = v;
      else if (k === 'text') n.textContent = String(v);
      else if (k === 'on') Object.keys(v).forEach(function (ev) { n.addEventListener(ev, v[ev]); });
      else if (k === 'value') n.value = v;
      else if (k === 'checked') n.checked = !!v;
      else if (k === 'disabled') n.disabled = !!v;
      else n.setAttribute(k, v === true ? '' : String(v));
    });
    for (var i = 2; i < arguments.length; i++) add(n, arguments[i]);
    return n;
  }
  // add(parent, child, child, [children]) - every argument after the parent, arrays flattened.
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) { c.forEach(function (x) { add(parent, x); }); continue; }
      parent.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function show() {
    clear(main);
    for (var i = 0; i < arguments.length; i++) add(main, arguments[i]);
    fit();
    try { main.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
  }
  function load(key, fallback) { try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode: kept for this visit only */ } }
  function num(v) { var n = Number(v); return isFinite(n) ? Math.max(0, Math.round(n)) : 0; }
  function enc(s) { return encodeURIComponent(s); }

  // The Exporter's time forms (CmdLogic TimeWords): a date and time "18 Nov 2026, 8:24 PM", a duration "00:04:12".
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dateTime(iso) {
    var t = Date.parse(iso || '');
    if (!t) return '';
    var d = new Date(t), hr = d.getHours();
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' + (hr % 12 === 0 ? 12 : hr % 12) + ':' + two(d.getMinutes()) + (hr < 12 ? ' AM' : ' PM');
  }
  // The history's When on two lines: the date ("9 Dec"; the year only when it is not this one) over the time ("5:28 PM").
  // Each line is kept whole (app.css .ln); the detail screens keep the full form of dateTime().
  function whenLines(iso) {
    var t = Date.parse(iso || '');
    if (!t) return null;
    var d = new Date(t), hr = d.getHours();
    return [d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()),
            (hr % 12 === 0 ? 12 : hr % 12) + ':' + two(d.getMinutes()) + (hr < 12 ? ' AM' : ' PM')];
  }
  function duration(ms) {
    var s = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
    return two(Math.floor(s / 3600)) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60);
  }

  // ---- tables: every list on this page is a plain table ------------------------------------------------------------
  // A cell wraps between words, and in a long name at "-", "_", "›", "/", "\" and "." (a <wbr> after each); a word is broken
  // inside only when it alone is wider than its column (app.css: overflow-wrap break-word; fit() below for a frame too narrow).
  function wb(text) {
    var s = String(text === null || text === undefined ? '' : text), out = [], from = 0;
    for (var i = 0; i < s.length - 1; i++) {
      if ('-_›/\\.'.indexOf(s.charAt(i)) >= 0 && /\S/.test(s.charAt(i + 1))) {
        out.push(document.createTextNode(s.slice(from, i + 1)), document.createElement('wbr'));
        from = i + 1;
      }
    }
    out.push(document.createTextNode(s.slice(from)));
    return out;
  }
  // cols: [{t: 'Model', cls: 'name'}, ...]; rows: arrays of cells (text or a node), or {full: node} - a line under the row
  // above it across the whole width (a set's reason).
  function table(label, cols, rows) {
    return h('div', { cls: 'table-wrap' },
      h('table', { cls: 'grid', 'aria-label': label },
        h('thead', null, h('tr', null, cols.map(function (c) { return h('th', { cls: c.cls || null, scope: 'col', text: c.t }); }))),
        h('tbody', null, rows.map(function (r) {
          if (!Array.isArray(r)) return h('tr', { cls: 'sub' }, h('td', { colspan: cols.length }, r.full));
          return h('tr', null, r.map(function (cell, i) {
            return h('td', { cls: cols[i].cls || null }, cell === null || cell === undefined ? '' : typeof cell === 'string' ? wb(cell) : cell);
          }));
        }))));
  }
  // Figures: label | value, one per line.
  function facts(label, pairs) {
    return h('div', { cls: 'table-wrap' },
      h('table', { cls: 'grid facts', 'aria-label': label },
        h('tbody', null, pairs.filter(function (p) { return p && p[1] !== '' && p[1] !== null && p[1] !== undefined; }).map(function (p) {
          return h('tr', null, h('th', { scope: 'row', text: p[0] }), h('td', null, typeof p[1] === 'string' ? wb(p[1]) : p[1]));
        }))));
  }
  // A table whose longest words cannot all fit its frame side by side (long names on a narrow phone). The browser has then
  // given each column exactly its longest word; the figure and word columns keep that, and the name columns share what is left,
  // the narrower name first in full, so only the column with the longest name breaks inside a word, and nothing is ever cut.
  // Run after each screen is drawn, when the fonts arrive and when the width changes.
  function fit() {
    Array.prototype.forEach.call(main.querySelectorAll('.table-wrap'), function (w) {
      var t = w.querySelector('table'), heads = t ? t.querySelectorAll('thead th') : [];
      if (!t || !heads.length) return;
      w.classList.remove('tight');
      t.style.tableLayout = '';
      Array.prototype.forEach.call(heads, function (th) { th.style.width = ''; });
      var room = w.clientWidth;
      var need = Array.prototype.map.call(heads, function (th, i) {
        var most = longest(th);
        Array.prototype.forEach.call(t.tBodies[0] ? t.tBodies[0].rows : [], function (r) {
          if (r.cells.length === heads.length) most = Math.max(most, longest(r.cells[i]));
        });
        var cs = getComputedStyle(th);
        return Math.ceil(most + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) + 1;
      });
      if (t.scrollWidth <= room + 1 && need.reduce(function (a, b) { return a + b; }, 0) <= room) return;
      var names = [], left = room;
      Array.prototype.forEach.call(heads, function (th, i) { if (th.classList.contains('name')) names.push(i); else left -= need[i]; });
      var give = need.slice();
      var all = need.reduce(function (a, b) { return a + b; }, 0);
      if (!names.length || left <= 0) give = need.map(function (n) { return n * room / all; });
      else {
        names.sort(function (a, b) { return need[a] - need[b]; });
        names.forEach(function (i, k) { give[i] = Math.min(need[i], left / (names.length - k)); left -= give[i]; });
      }
      w.classList.add('tight');
      t.style.tableLayout = 'fixed';
      Array.prototype.forEach.call(heads, function (th, i) { th.style.width = Math.floor(give[i]) + 'px'; });
    });
  }
  // The width of a cell's longest word on one line (a word ends at a space or after - _ › / \ .), measured. A line kept whole
  // (.ln, the history's When) counts as one word.
  function longest(cell) {
    var most = 0, walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT), range = document.createRange(), n, m;
    while ((n = walk.nextNode())) {
      var re = n.parentNode && n.parentNode.closest && n.parentNode.closest('.ln') ? /[\s\S]+/g : /[^\s\-_›\/\\.]*[\-_›\/\\.]|[^\s\-_›\/\\.]+/g;
      while ((m = re.exec(n.data))) {
        if (!m[0]) { re.lastIndex++; continue; }
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        var wd = 0, rs = range.getClientRects();
        for (var k = 0; k < rs.length; k++) wd += rs[k].width;
        most = Math.max(most, wd);
      }
    }
    return most;
  }
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit, function () { /* the system font stays */ });
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit);
  function line(text) { return h('p', { cls: 'say', role: 'status', text: text }); }
  function back(href, text) { return h('a', { cls: 'btn ghost', href: href, text: text }); }
  function actions() { var d = h('div', { cls: 'actions' }); add(d, Array.prototype.slice.call(arguments)); return d; }
  function link(href, text) { return h('a', { href: href }, wb(text)); }

  // ---- theme ---------------------------------------------------------------------------------------------------
  var themeBtn = document.getElementById('theme');
  var THEMES = ['auto', 'light', 'dark'];
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    themeBtn.textContent = t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Auto';
    themeBtn.setAttribute('aria-label', 'Theme: ' + themeBtn.textContent);
  }
  var theme = load(STORE_THEME, 'auto');
  applyTheme(theme);
  themeBtn.addEventListener('click', function () {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    save(STORE_THEME, theme);
    applyTheme(theme);
  });

  // ---- connection ----------------------------------------------------------------------------------------------
  var offlineBar = document.getElementById('offline');
  function setOnline(on) { offlineBar.hidden = !!on; }
  window.addEventListener('online', function () { setOnline(true); route(); });
  window.addEventListener('offline', function () { setOnline(false); });
  setOnline(navigator.onLine !== false);

  // ---- sessions: one per email (spec §15 v1) ---------------------------------------------------------------------
  function sessions() { return load(STORE_SESSIONS, []).filter(function (s) { return s && s.email && s.session && (!s.expires || s.expires > Date.now()); }); }
  function setSessions(list) { save(STORE_SESSIONS, list); }
  function sessionOf(email) { return sessions().filter(function (s) { return s.email === email; })[0] || null; }
  function forget(email) { setSessions(sessions().filter(function (s) { return s.email !== email; })); }

  // ---- the server's answers, in plain lines (no advice; the way back is a control) --------------------------------
  var WORDS = {
    invalid_email: 'Not an email address.',
    // PLAN 40.24 item 107 part 3b: the server answers a wrong code and an address never sent one alike (no_code is an older server's).
    no_code: 'Wrong code for this address.',
    bad_code: 'Wrong code for this address.',
    too_many_attempts: 'Too many wrong codes.',
    expired_code: 'The code has expired.',
    mail_failed: 'The code could not be mailed.',
    remote_off: 'Remote export is not switched on for this email.',
    bad_session: 'Signed out.',
    revoked: 'Access to Quick Tools was removed for this email.',
    busy: 'The server is busy.',
    network: 'No connection to the server.',
    not_set_up: 'This page is not connected to a server yet.',
    not_your_job: 'This export is not one of yours.',
    finished: 'This export has already ended.',
    // r_job_new (client-contract.md, the refusal table)
    old_job: 'This phone page is older than the PC: it runs saved export sets only.',
    unknown_set: 'This export set is not on the PC any more.',
    set_not_ready: 'Cannot run from the phone.',
    no_registry: 'This PC has not listed its export sets yet.',
    acc_off: 'ACC models are switched off.',
    not_your_pc: 'This PC is not paired with this email.',
    pc_offline: 'This PC is offline: not seen in the last 3 minutes.',
    pc_busy: 'This PC is running another export.',
    day_limit: 'No exports left today.',
    // part 3b: the PC's refusal when a run of the set is going on it now (its finish carries the PC's own line as the headline)
    set_running: 'This export set is running on this PC now.',
    // PLAN 40.24 item 142: the folder chosen for one run (the server's and the PC's words, RemoteCheck)
    bad_folder: 'The PC could not read the chosen folder.',
    folder_not_offered: 'This PC cannot write this export set into a chosen folder.',
    folder_gone: 'That folder is no longer one the phone may use.',
    bad_folder_name: 'A folder name is not a plain folder name.',
    folder_too_deep: 'More than 6 new folders in one run.',
    folder_too_long: 'The folder\'s path would be longer than 240 characters.',
    folder_outside: 'That folder is outside the folders the phone may use.',
    folder_link: 'A folder on the way is a link to another place.',
    folder_unreachable: 'That folder cannot be reached on the PC now.',
    folder_not_made: 'The folder could not be made on the PC.'
  };

  // ---- PLAN 40.24 item 142: a folder name made on the phone --------------------------------------------------------------
  // The server's and the PC's own rule (backend remoteSubfolderError_, CmdLogic RemoteNames; the shared cases in
  // tools\BackendCheck\remote-name-cases.json): NFC first; no control or format character; at most 80 characters; no "..", \ / : < > " | ? *;
  // no space at either end, no dot or space at the end; not a name Windows keeps for itself.
  var RESERVED = ['CON', 'PRN', 'AUX', 'NUL', 'CONIN$', 'CONOUT$',
    'COM0', 'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9', 'COM\u00b9', 'COM\u00b2', 'COM\u00b3',
    'LPT0', 'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9', 'LPT\u00b9', 'LPT\u00b2', 'LPT\u00b3'];
  var CONTROL_RX = /[\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0605\u061c\u06dd\u070f\u08e2\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb]|\ud804[\udcbd\udccd]|\ud80d[\udc30-\udc3f]|\ud82f[\udca0-\udca3]|\ud834[\udd73-\udd7a]|\udb40[\udc01\udc20-\udc7f]/;
  function nfc(s) { try { return String(s || '').normalize('NFC'); } catch (e) { return String(s || ''); } }
  function plainNameError(s) {
    s = nfc(s);
    if (!s) return 'spaces';
    if (CONTROL_RX.test(s)) return 'control';
    if (s.trim() !== s) return 'spaces';
    if (s.indexOf('..') >= 0) return 'dots';
    if (/[\\\/]/.test(s)) return 'separator';
    if (s.indexOf(':') >= 0) return 'drive';
    if (/[<>"|?*]/.test(s)) return 'character';
    if (/[. ]$/.test(s)) return 'trailing';
    if (RESERVED.indexOf(s.split('.')[0].toUpperCase().trim()) >= 0) return 'reserved';
    return '';
  }
  function folderNameError(s) { s = nfc(s); if (!s) return ''; if (s.length > 80) return 'too_long'; return plainNameError(s); }
  window.QT_RULES = { folderNameError: folderNameError };   // PhoneCheck runs the shared case list through it
  var NAME_WORDS = {
    too_long: 'At most 80 characters.', spaces: 'No space at the start or the end.', control: 'No tabs or line breaks.',
    dots: 'No "..".', separator: 'One folder only: no \\ or /.', drive: 'No ":".', character: 'No < > " | ? *.',
    trailing: 'It cannot end with a dot or a space.', reserved: 'Windows keeps that name for itself.'
  };
  var NEW_MAX = 6, NAMES_MAX = 10;   // the PC's limits (CmdLogic RemoteOut): new folders in one run, names below a folder
  // A wait in seconds as the page says it: "42 s", "30 min", "8 h 20 min" (never thousands of seconds).
  function waitWords(sec) {
    var s = num(sec);
    if (s < 60) return s + ' s';
    var m = Math.ceil(s / 60);
    if (m < 60) return m + ' min';
    var hrs = Math.floor(m / 60), rest = m % 60;
    return hrs + ' h' + (rest ? ' ' + rest + ' min' : '');
  }
  function say(r) {
    if (!r) return WORDS.network;
    // PLAN 40.24 item 107 part 3a: the phone sign-in's own limits (code requests an hour, wrong codes a day) carry their wait.
    if (r.error === 'rate_limited' && r.limit === 'guesses') return 'Too many wrong codes today: the next try in ' + waitWords(r.wait) + '.';
    if (r.error === 'rate_limited' && r.limit === 'codes') return r.wait ? 'Too many codes for this address: the next in ' + waitWords(r.wait) + '.' : 'Too many codes for this address in an hour.';
    if (r.error === 'rate_limited') return r.wait ? 'One export a minute: the next in ' + waitWords(r.wait) + '.' : 'Too many codes for this address in an hour.';
    if (r.error === 'day_limit' && r.max) return num(r.max) + ' exports a day: none left today.';
    if (r.error === 'set_not_ready' && r.detail) return 'Cannot run from the phone: ' + String(r.detail);
    if (r.error === 'bad_folder_name' && NAME_WORDS[r.detail]) return WORDS.bad_folder_name + ' ' + NAME_WORDS[r.detail];
    return WORDS[r.error] || ('Refused by the server (' + (r.error || 'unknown') + ').');
  }
  // Refusals of r_job_new that a second press would not change: the Export control goes, Back stays.
  var FINAL = ['old_job', 'unknown_set', 'set_not_ready', 'no_registry', 'acc_off', 'not_your_pc', 'pc_offline', 'pc_busy', 'day_limit', 'remote_off', 'revoked', 'bad_session'];

  async function call(action, body, email) {
    if (!CFG.exec) return { ok: false, error: 'not_set_up' };
    var payload = Object.assign({ action: action }, body || {});
    if (email) {
      var s = sessionOf(email);
      if (!s) return { ok: false, error: 'bad_session' };
      payload.session = s.session;
    }
    var res;
    try {
      var r = await fetch(CFG.exec, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow', cache: 'no-store' });
      res = await r.json();
      setOnline(true);
    } catch (e) {
      setOnline(false);
      return { ok: false, error: 'network' };
    }
    if (res && !res.ok && (res.error === 'bad_session' || res.error === 'revoked') && email) forget(email);
    return res || { ok: false, error: 'network' };
  }

  // ---- routing (#/, #/signin, #/pc/<email>/<pc>, #/set/<email>/<pc>/<set>, #/job/<email>/<id>, #/history) ---------
  var timer = null;
  function stopPoll() { if (timer) { clearTimeout(timer); timer = null; } }
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  function pcHash(email, pc) { return '#/pc/' + enc(email) + '/' + enc(pc); }
  function setHash(email, pc, set) { return '#/set/' + enc(email) + '/' + enc(pc) + '/' + enc(set); }
  function jobHash(email, id) { return '#/job/' + enc(email) + '/' + enc(id); }
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && /^#\/job\//.test(location.hash)) route(); });

  function route() {
    stopPoll();
    var parts = (location.hash || '#/').replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    if (!CFG.exec) return notSetUp();
    if (parts[0] === 'signin' || sessions().length === 0) return signIn(parts[0] === 'signin' && sessions().length > 0);
    if (parts[0] === 'pc' && parts[1] && parts[2]) return pcView(parts[1], parts[2]);
    if (parts[0] === 'set' && parts[1] && parts[2] && parts[3]) return setView(parts[1], parts[2], parts[3]);
    if (parts[0] === 'job' && parts[1] && parts[2]) return jobView(parts[1], parts[2]);
    if (parts[0] === 'history') return history();
    return home();
  }

  function notSetUp() {
    show(h('h1', { text: 'Not set up' }), line(WORDS.not_set_up));
  }

  // ---- 1. sign-in ------------------------------------------------------------------------------------------------
  // PLAN 40.24 item 107 part 3a (review 9): one line for the next sign-in screen (a sign-out the server did not hear).
  var pending = '';
  var SIGNED_OUT_HERE = 'Signed out on this phone; the server was not reached.';

  // Sign out (one email, or every phone of it): forgotten on this phone whatever the server answers; when the server was not reached the
  // sign-in screen says so.
  async function signOut(action, email) {
    var r = await call(action, {}, email);
    forget(email);
    if (!r || r.error === 'network') { pending = SIGNED_OUT_HERE; go('#/signin'); return; }
    route();
  }

  function signIn(adding, email0, said) {
    var email = h('input', { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, id: 'email', value: email0 || '' });
    var err = h('p', { cls: 'say', role: 'alert', text: said || pending || '' });
    pending = '';
    var btn = h('button', { cls: 'btn block', type: 'submit', text: 'Send code' });
    var form = h('form', { cls: 'form', on: { submit: async function (ev) {
      ev.preventDefault();
      err.textContent = '';
      btn.disabled = true;
      var r = await call('r_send_code', { email: email.value.trim() });
      btn.disabled = false;
      if (!r.ok) { err.textContent = say(r); return; }
      codeStep(email.value.trim().toLowerCase());
    } } },
      h('label', { cls: 'field', for: 'email' }, h('span', { text: 'Email' }), email), err, btn);
    show(h('h1', { text: 'Sign in' }), form, adding ? actions(back('#/', 'PCs')) : null);
  }

  function codeStep(email) {
    var code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]*', maxlength: '6', cls: 'code-input', id: 'code' });
    var err = h('p', { cls: 'say', role: 'alert' });
    var btn = h('button', { cls: 'btn block', type: 'submit', text: 'Sign in' });
    var form = h('form', { cls: 'form', on: { submit: async function (ev) {
      ev.preventDefault();
      err.textContent = '';
      btn.disabled = true;
      var r = await call('r_verify', { email: email, code: code.value.trim(), device: deviceLabel() });
      btn.disabled = false;
      if (!r.ok) { err.textContent = say(r); return; }
      var list = sessions().filter(function (s) { return s.email !== r.email; });
      list.push({ email: r.email, session: r.session, expires: r.expires });
      setSessions(list);
      go('#/');
    } } },
      h('label', { cls: 'field', for: 'code' }, h('span', { text: '6-digit code' }), code), err, btn);
    var again = h('button', { cls: 'btn ghost', type: 'button', text: 'Send a new code', on: { click: async function () {
      again.disabled = true;
      var r = await call('r_send_code', { email: email });
      again.disabled = false;
      err.textContent = r.ok ? 'A new code was sent.' : say(r);
    } } });
    show(h('h1', { text: 'Code' }),
      h('p', { cls: 'lead' }, 'Sent to ', h('span', { cls: 'mono', text: email }), ' if remote export is switched on for it. It lasts 10 minutes.'),
      form,
      actions(again, h('button', { cls: 'btn ghost', type: 'button', text: 'Another email', on: { click: function () { signIn(sessions().length > 0); } } })));
    code.focus();
  }

  function deviceLabel() {
    var ua = navigator.userAgent || '';
    var os = /iPhone|iPad/.test(ua) ? (/iPad/.test(ua) ? 'iPad' : 'iPhone') : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Phone';
    var br = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
    return os + ' · ' + br;
  }

  // ---- 2. the PCs, per signed-in email; 8. sign out ----------------------------------------------------------------
  // Where remote export is switched on: the Exporter's menu as it is now (ExportWindow.Build18b.cs: the small ▾ beside Send feedback).
  var WHERE = 'Remote export is switched on for a PC in the Exporter in Revit: ▾ beside Send feedback › Allow remote export on this PC.';

  function pcStatus(email, p) {
    var where = p.online ? 'Online' : 'Offline, last seen ' + (dateTime(p.last_seen) || 'never');
    if (!p.busy) return where;
    return [p.online ? null : where + ', ', link(jobHash(email, p.busy), p.online ? 'Busy' : 'busy')];
  }

  async function home() {
    var list = sessions();
    show(h('h1', { text: 'PCs' }), h('p', { cls: 'lead', text: 'Reading…' }));
    var results = await Promise.all(list.map(function (s) { return call('r_pcs', {}, s.email).then(function (r) { return { email: s.email, r: r }; }); }));
    var groups = results.map(function (g) {
      var out = h('section', { cls: 'group' }, h('h2', { cls: 'mono', text: g.email }));
      if (!g.r.ok) add(out, line(say(g.r)));
      else if (!g.r.pcs.length) add(out, line('No PC paired with this email.'));
      else {
        add(out, table('PCs of ' + g.email, [{ t: 'PC', cls: 'name' }, { t: 'Status' }, { t: 'Export sets', cls: 'num' }], g.r.pcs.map(function (p) {
          var open = p.online && !p.busy;
          return [open ? link(pcHash(g.email, p.pc), p.name) : p.name, pcStatus(g.email, p), String(num(p.sets))];
        })));
      }
      var everywhere = h('button', { cls: 'btn ghost small', type: 'button', text: 'Sign out everywhere', on: { click: async function () {
        if (everywhere.getAttribute('data-armed') !== '1') { everywhere.setAttribute('data-armed', '1'); everywhere.textContent = 'Tap again: every phone of this email'; return; }
        everywhere.disabled = true;
        await signOut('r_signout_all', g.email);
      } } });
      add(out, h('div', { cls: 'actions' },
        h('button', { cls: 'btn ghost small', type: 'button', text: 'Sign out', on: { click: async function () {
          await signOut('r_signout', g.email);
        } } }), everywhere));
      return out;
    });
    show(h('h1', { text: 'PCs' }), groups,
      h('p', { cls: 'where', text: WHERE }),
      actions(back('#/history', 'History'), back('#/signin', 'Add email')));
  }

  // ---- 3. a PC's export sets -----------------------------------------------------------------------------------------
  function setsOf(r) { return (r && r.registry && Array.isArray(r.registry.sets)) ? r.registry.sets : []; }

  async function pcView(email, pc) {
    show(h('h1', { text: 'Export sets' }), h('p', { cls: 'lead', text: 'Reading…' }));
    var r = await call('r_pc', { pc: pc }, email);
    if (!r.ok) return show(h('h1', { text: 'Export sets' }), line(say(r)), actions(back('#/', 'PCs')));
    var sets = setsOf(r);
    var reg = r.registry || {};
    var total = num(reg.total);
    var open = r.online && !r.busy;
    // A set that cannot run: its reason on its own line under the row, across the whole table.
    var rows = [];
    sets.forEach(function (s) {
      var ready = s.ready !== false;
      var name = ready && open ? link(setHash(email, pc, s.id), s.name) : h('span', null, wb(s.name));
      rows.push([name, String(num(s.models)), s.formats || '', s.folder || '']);
      if (!ready) rows.push({ full: h('div', { cls: 'why' }, wb('Cannot run from the phone: ' + (s.why || ''))) });
    });
    show(h('h1', { text: r.name }),
      facts('This PC', [['Status', pcStatus(email, r)], ['Revit', (reg.years || []).join(', ')],
        ['Export sets', total > sets.length ? sets.length + ' of ' + total + ' listed' : String(sets.length)]]),
      sets.length
        ? table('Export sets of ' + r.name, [{ t: 'Set', cls: 'name' }, { t: 'Models', cls: 'num' }, { t: 'Formats' }, { t: 'Folder', cls: 'name' }], rows)
        : line(r.registry && r.registry.v ? 'No export set on this PC.' : WORDS.no_registry),
      actions(back('#/', 'PCs')));
  }

  // ---- 4. one set before Export --------------------------------------------------------------------------------------
  async function setView(email, pc, id) {
    show(h('h1', { text: 'Export set' }), h('p', { cls: 'lead', text: 'Reading…' }));
    var r = await call('r_pc', { pc: pc }, email);
    var toSets = back(pcHash(email, pc), 'Back to the sets');
    if (!r.ok) return show(h('h1', { text: 'Export set' }), line(say(r)), actions(toSets, back('#/', 'PCs')));
    var s = setsOf(r).filter(function (x) { return x.id === id; })[0];
    if (!s) return show(h('h1', { text: 'Export set' }), line(WORDS.unknown_set), actions(toSets));
    var left = Array.isArray(s.left) ? s.left : [];
    var models = num(s.models);
    var will = Math.max(0, models - left.length);
    var ready = s.ready !== false;
    var known = r.registry && r.registry.at ? dateTime(r.registry.at) : '';
    // PLAN 40.24 item 142: a folder for this run only, offered when the server lists the PC's folders (an older server does not) AND the set
    // says its Revit's Quick Tools honours a chosen folder (`pick`). No choice = the set's own folder, as before; the saved set never changes.
    var folders = Array.isArray(r.folders) ? r.folders : null;
    var canPick = !!(folders && folders.length && s.pick === true && ready && r.online && !r.busy);
    var choice = null;   // { root, names, label, fresh: names made on the phone (made on the PC when the run starts) }

    var err = line('');
    var mail = h('input', { type: 'checkbox', id: 'mail', checked: true });
    var exportBtn = h('button', { cls: 'btn', type: 'button', text: 'Export', on: { click: async function () {
      exportBtn.disabled = true;
      err.textContent = '';
      // The phone sends the set only (client-contract.md): kind, pc, set, mail - and, when one was chosen, the folder (its id and names).
      var job = { kind: 'set', pc: pc, set: s.id, mail: !!mail.checked };
      if (choice) job.out = { root: choice.root, names: choice.names.slice() };
      var res = await call('r_job_new', { job: job }, email);
      if (res.ok) return go(jobHash(email, res.job));
      err.textContent = say(res);
      if (FINAL.indexOf(res.error) >= 0) { runBox.hidden = true; }
      else exportBtn.disabled = false;
    } } });
    var runBox = h('div', { cls: 'run-box' },
      h('label', { cls: 'check', for: 'mail' }, mail, h('span', { text: 'Email me the result' })),
      actions(exportBtn));

    var blocked = !ready ? 'Cannot run from the phone: ' + (s.why || '')
                : !r.online ? 'This PC is offline: last seen ' + (dateTime(r.last_seen) || 'never') + '.'
                : r.busy ? null : '';
    function drawSet() {
      var folderCell = choice ? choice.label : (s.folder || '');
      var change = canPick ? h('div', { cls: 'actions' },
        h('button', { cls: 'btn ghost small', type: 'button', text: 'Change folder', on: { click: function () { drawPicker(choice ? choice.root : '', choice ? choice.names.slice() : [], choice ? choice.fresh.slice() : []); } } }),
        choice ? h('button', { cls: 'btn ghost small', type: 'button', text: 'Use the set\'s own folder', on: { click: function () { choice = null; drawSet(); } } }) : null) : null;
      show(h('p', { cls: 'lead mono', text: r.name }),
        h('h1', { text: s.name }),
        h('p', { cls: 'figure' }, h('b', { text: will + ' of ' + models }), ' models will be exported'),
        facts('The set', [['Models', String(models)], ['Formats', s.formats || ''], ['Folder', folderCell],
          choice && choice.fresh.length ? ['New folders', choice.fresh.join(', ') + ' (made on the PC when the export starts)'] : null,
          ['Revit', s.year || '']]),
        change,
        choice ? h('p', { cls: 'muted small', text: 'This export only. The saved set keeps its own folder.' }) : null,
        left.length ? [h('h2', { text: 'Left out' }),
          h('p', { cls: 'muted small', text: known ? 'As the PC listed it, ' + known + '.' : 'As the PC last listed it.' }),
          table('Left out', [{ t: 'Model', cls: 'name' }, { t: 'Reason' }], left.map(function (x) { return [String(x[0] || ''), String(x[1] || '')]; }))] : null,
        blocked ? line(blocked) : null,
        r.busy ? h('p', { cls: 'say' }, 'This PC is running another export: ', link(jobHash(email, r.busy), 'the run'), '.') : null,
        ready && r.online && !r.busy ? runBox : null,
        err,
        actions(toSets));
    }

    // The picker: the folders the phone may use (the set's own first), then inside one: its folders by name, Up, New folder, Use this folder.
    // `names` the path below the chosen folder; `fresh` the names made here (not on the PC yet).
    function drawPicker(rootId, names, fresh) {
      var toSet = h('button', { cls: 'btn ghost', type: 'button', text: 'Back to the set', on: { click: drawSet } });
      if (!rootId) {
        var list = folders.slice().sort(function (a, b) { return (b.id === s.root ? 1 : 0) - (a.id === s.root ? 1 : 0); });
        return show(h('p', { cls: 'lead mono', text: s.name }), h('h1', { text: 'Folder' }),
          table('Folders the phone may use', [{ t: 'Folder', cls: 'name' }, { t: '' }], list.map(function (f) {
            var name = f.reach !== false
              ? h('button', { cls: 'linkbtn', type: 'button', on: { click: function () { drawPicker(f.id, [], []); } } }, wb(f.label))
              : h('span', null, wb(f.label));
            return [name, f.reach === false ? 'Not reachable on the PC' : (f.id === s.root ? 'The set\'s folder' : '')];
          })),
          actions(toSet));
      }
      var root = folders.filter(function (f) { return f.id === rootId; })[0];
      if (!root) return drawPicker('', [], []);
      // The node where we are: the PC's names, then the names made here.
      var level = root.tree || [], node = null, more = !!root.more, listed = true;
      names.forEach(function (n) {
        if (!listed) return;
        var hit = (level || []).filter(function (x) { return x.n.toLowerCase() === n.toLowerCase(); })[0];
        if (!hit) { listed = false; level = []; more = false; return; }
        node = hit; level = hit.c || []; more = !!hit.more;
      });
      var here = level.map(function (x) { return x.n; });
      fresh.forEach(function (f) {
        var at = f.split('\u0000');
        if (at.length === names.length + 1 && at.slice(0, -1).join('\u0000').toLowerCase() === names.join('\u0000').toLowerCase()
            && here.every(function (x) { return x.toLowerCase() !== at[at.length - 1].toLowerCase(); })) here.push(at[at.length - 1]);
      });
      here.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0; });
      var isFresh = function (path) { return fresh.some(function (f) { return f.toLowerCase() === path.join('\u0000').toLowerCase(); }); };
      var newCount = function (path) { var n = 0; for (var i = 1; i <= path.length; i++) if (isFresh(path.slice(0, i))) n++; return n; };
      var label = [root.label].concat(names).join(' › ');
      var input = h('input', { type: 'text', id: 'newfolder', autocomplete: 'off', maxlength: '120', 'aria-label': 'New folder' });
      var hint = h('p', { cls: 'say', role: 'status' });
      var makeBtn = h('button', { cls: 'btn ghost small', type: 'button', text: 'New folder', disabled: true });
      var full = names.length >= NAMES_MAX || newCount(names) >= NEW_MAX;
      function check() {
        var v = nfc(input.value);
        var e = v ? folderNameError(v) : '';
        var there = here.filter(function (x) { return x.toLowerCase() === v.toLowerCase(); })[0];
        hint.textContent = e ? NAME_WORDS[e] : there ? 'That folder is there: it opens.' : '';
        makeBtn.disabled = !v || !!e;
        return { v: v, e: e, there: there };
      }
      input.addEventListener('input', check);
      makeBtn.addEventListener('click', function () {
        var c = check();
        if (!c.v || c.e) return;
        if (c.there) return drawPicker(rootId, names.concat([c.there]), fresh);
        var path = names.concat([c.v]);
        drawPicker(rootId, path, fresh.concat([path.join('\u0000')]));
      });
      var up = h('button', { cls: 'btn ghost small', type: 'button', text: 'Up', on: { click: function () {
        if (!names.length) return drawPicker('', [], []);
        drawPicker(rootId, names.slice(0, -1), fresh);   // a folder made here stays listed, marked New
      } } });
      var use = h('button', { cls: 'btn', type: 'button', text: 'Use this folder', on: { click: function () {
        var made = [];
        for (var i = 1; i <= names.length; i++) if (isFresh(names.slice(0, i))) made.push(names[i - 1]);
        choice = { root: rootId, names: names.slice(), label: label, fresh: made };
        if (!names.length && rootId === s.root) choice = null;   // the set's own folder itself: no choice to send
        drawSet();
      } } });
      show(h('p', { cls: 'lead mono', text: s.name }), h('h1', { text: 'Folder' }),
        facts('Where', [['In', label], newCount(names) ? ['New', names.filter(function (n, i) { return isFresh(names.slice(0, i + 1)); }).join(', ') + ' (made on the PC when the export starts)'] : null]),
        actions(up, use),
        here.length
          ? table('Folders in ' + label, [{ t: 'Folder', cls: 'name' }, { t: '' }], here.map(function (n) {
            var path = names.concat([n]);
            return [h('button', { cls: 'linkbtn', type: 'button', on: { click: function () { drawPicker(rootId, path, fresh); } } }, wb(n)), isFresh(path) ? 'New' : ''];
          }))
          : line(listed ? 'No folder in it.' : 'No folder in it yet.'),
        more ? h('p', { cls: 'muted small', text: 'More folders on the PC are not shown here.' }) : null,
        full ? line(names.length >= NAMES_MAX ? 'No deeper folder from the phone.' : 'At most ' + NEW_MAX + ' new folders in one export.')
             : h('div', { cls: 'run-box' }, h('label', { cls: 'field', for: 'newfolder' }, h('span', { text: 'New folder' }), input), hint, actions(makeBtn)),
        actions(toSet));
    }
    drawSet();
  }

  // ---- 5, 6. a job: the run, then the finish --------------------------------------------------------------------------
  var ACTIVE = ['queued', 'claimed', 'running', 'lost'];
  var STATE_WORDS = { queued: 'Waiting for the PC', claimed: 'Starting the background Revit', running: 'Exporting', done: 'Done', failed: 'Failed',
                      cancelled: 'Cancelled', refused: 'Refused by the PC', lost: 'No word from the PC for 10 minutes', expired: 'Not picked up by the PC in 15 minutes' };

  function stateWords(j) { return STATE_WORDS[j.state] || String(j.state || ''); }
  // The Result line of a finish: a done job with a model partly exported reads "Partly exported" (the Exporter's words); a run the PC
  // stopped (summary.stopped: its watch, the 12 hours, the memory, the hidden Revit gone) reads "Stopped" (part 3b; a cancel keeps its own
  // word); every other state its own word (the headline and the Files figure already say what was written).
  function resultWords(j, partial, stopped) {
    if (stopped && j.state !== 'cancelled') return 'Stopped';
    return j.state === 'done' && partial ? 'Partly exported' : stateWords(j);
  }

  // One row per model, in the set's order: Model, Result (the PC's words exactly), Files.
  function modelTable(rows) {
    if (!rows || !rows.length) return null;
    return table('Models', [{ t: 'Model', cls: 'name' }, { t: 'Result', cls: 'result' }, { t: 'Files', cls: 'num' }], rows.map(function (m) {
      return [h('span', { title: String(m.name || '') }, wb(m.name || '')), String(m.words || ''), String(num(m.files))];
    }));
  }

  async function jobView(email, id) {
    var r = await call('r_job', { job: id }, email);
    if (!r.ok) return show(h('h1', { text: 'Export' }), line(say(r)), actions(back('#/', 'PCs'), back('#/history', 'History')));
    var j = r.job;
    var active = ACTIVE.indexOf(j.state) >= 0;
    show(active ? runView(email, j) : finishView(email, j));
    if (active && !document.hidden) timer = setTimeout(function () { if (location.hash === jobHash(email, id)) jobView(email, id); }, POLL_MS);
  }

  function runView(email, j) {
    var pr = j.progress || {};
    var pct = Math.max(0, Math.min(100, num(pr.percent)));
    var cancel = h('button', { cls: 'btn ghost', type: 'button', text: j.cancel ? 'Cancelling' : 'Cancel', disabled: j.cancel });
    cancel.addEventListener('click', async function () {
      if (cancel.getAttribute('data-armed') !== '1') { cancel.setAttribute('data-armed', '1'); cancel.textContent = 'Tap again to cancel'; return; }
      cancel.disabled = true;
      var res = await call('r_cancel', { job: j.id }, email);
      cancel.textContent = res.ok ? 'Cancelling' : say(res);
      route();
    });
    // PLAN 40.24 item 142 (his "its frozen": "Exporting, 0 %, starting" for 5 minutes): until the background Revit has started the set's
    // first model (no row yet, the PC's own "starting" stage), the run says the background Revit is starting and how long it has waited.
    var starting = j.state === 'claimed' || (j.state === 'running' && !(pr.models && pr.models.length) && !num(pr.percent) && (!pr.stage || pr.stage === 'starting'));
    var since = Date.parse(j.claimed || j.created || '') || 0;
    var head = starting ? STATE_WORDS.claimed : j.state === 'running' && pr.headline ? String(pr.headline) : stateWords(j);
    return [
      h('p', { cls: 'lead mono', text: (j.pc_name || '') + (j.set_name ? ' · ' + j.set_name : '') }),
      h('h1', { text: head }),
      facts('The run', [
        ['Status', (starting ? STATE_WORDS.claimed : stateWords(j)) + (j.cancel ? ', cancelling' : '')],
        starting && since ? ['Waiting', waitWords((Date.now() - since) / 1000)] : null,
        !starting && (j.state === 'running' || j.state === 'lost') ? ['Done', pct + ' %'] : null,
        pr.stage && !starting ? ['Stage', String(pr.stage)] : null,
        !starting && (j.state === 'running' || j.state === 'lost') ? ['Files', String(num(pr.files))] : null,
        ['Models', String(num(j.models))],
        j.folder ? ['Folder', String(j.folder)] : null,
        ['Started', dateTime(j.created)],
        ['Last word from the PC', dateTime(j.updated)]]),
      modelTable(pr.models),
      actions(cancel, back('#/', 'PCs'))
    ];
  }

  function finishView(email, j) {
    var s = j.summary || {};
    var od = s.onedrive && s.onedrive.path ? s.onedrive : null;
    // Gate B 7: the OneDrive link only when it is an https address (never javascript: or data:).
    var odWeb = od && /^https:\/\/[^\s]+$/i.test(String(od.web || '')) ? String(od.web) : '';
    var copyBtn = od ? h('button', { cls: 'btn ghost small', type: 'button', text: 'Copy path', on: { click: function () {
      var t = 'OneDrive/' + od.path;
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { copyBtn.textContent = 'Copied'; }, function () { copyBtn.textContent = t; });
      else copyBtn.textContent = t;
    } } }) : null;
    // a refusal's code word never reaches the screen: with no headline of the PC's, the page's own plain line for the word
    var head = s.headline || (s.refusal ? (WORDS[s.refusal] || 'Refused by the PC') : stateWords(j));
    return [
      h('p', { cls: 'lead mono', text: (j.pc_name || '') + (j.set_name ? ' · ' + j.set_name : '') }),
      h('h1', { text: String(head) }),
      facts('The finish', [
        ['Result', resultWords(j, s.partial === true, s.stopped === true)],
        ['Files written', String(num(s.files))],
        s.ms ? ['Time taken', duration(s.ms)] : null,
        ['Finished', dateTime(j.finished || j.updated)],
        ['Folder', s.folder || j.folder || ''],
        ['Report', s.report || ''],
        od ? ['OneDrive', h('span', { cls: 'mono', text: String(od.path) })] : null]),
      od ? h('div', { cls: 'actions' }, odWeb ? h('a', { cls: 'btn small', href: odWeb, target: '_blank', rel: 'noopener noreferrer', text: 'Open in OneDrive' }) : null, copyBtn) : null,
      modelTable(s.models),
      actions(j.set ? back(setHash(email, j.pc, j.set), 'Export again') : null, back('#/', 'PCs'), back('#/history', 'History'))
    ];
  }

  // ---- 7. history ------------------------------------------------------------------------------------------------------
  async function history() {
    show(h('h1', { text: 'History' }), h('p', { cls: 'lead', text: 'Reading…' }));
    var list = sessions();
    var results = await Promise.all(list.map(function (s) { return call('r_jobs', { limit: 30 }, s.email).then(function (r) { return { email: s.email, r: r }; }); }));
    var rows = [];
    var problems = [];
    results.forEach(function (g) {
      if (!g.r.ok) { problems.push(g.email + ': ' + say(g.r)); return; }
      g.r.jobs.forEach(function (j) { rows.push({ email: g.email, j: j }); });
    });
    rows.sort(function (a, b) { return (Date.parse(b.j.created) || 0) - (Date.parse(a.j.created) || 0); });
    show(h('h1', { text: 'History' }),
      problems.map(function (p) { return line(p); }),
      rows.length
        ? table('Exports', [{ t: 'When', cls: 'when' }, { t: 'PC and set', cls: 'name' }, { t: 'Result', cls: 'result' }, { t: 'Files', cls: 'num' }], rows.map(function (x) {
          var j = x.j, s = j.summary;
          // The headline as the PC sent it, nothing added; without one, the state's words.
          var result = s && s.headline ? String(s.headline) : resultWords(j, !!(s && s.partial === true), !!(s && s.stopped === true));
          var when = whenLines(j.created);
          return [when ? h('a', { href: jobHash(x.email, j.id) }, h('span', { cls: 'ln', text: when[0] }), h('span', { cls: 'ln', text: when[1] }))
                       : link(jobHash(x.email, j.id), '-'),
                  // PLAN 40.24 item 142: the folder the run wrote into, under the PC.
                  [h('div', null, wb(j.set_name || '')), h('div', { cls: 'why' }, wb(j.pc_name || '')), j.folder ? h('div', { cls: 'why' }, wb(String(j.folder))) : null],
                  result, s ? String(num(s.files)) : ''];
        }))
        : line('No export yet.'),
      actions(back('#/', 'PCs')));
  }

  // ---- start -------------------------------------------------------------------------------------------------------
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* the page works without it */ }); });
  }
  route();
})();
