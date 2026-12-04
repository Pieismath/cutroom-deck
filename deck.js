(function () {
  var stage = document.getElementById('stage');
  var slides = Array.prototype.slice.call(stage.children);
  var hud = document.getElementById('hud');
  var cur = -1, busy = false;

  // Pinned elements listed before the first flow child sit behind the flow content.
  slides.forEach(function (s) {
    for (var i = 0; i < s.children.length; i++) {
      var c = s.children[i];
      if (c.tagName === 'ASIDE') continue;
      s.classList.add('on');
      var pinned = getComputedStyle(c).position === 'absolute';
      s.classList.remove('on');
      if (!pinned) break;
      c.style.zIndex = '-1';
    }
  });

  // Block arrows.
  document.querySelectorAll('x-shape').forEach(function (el) {
    var kind = el.getAttribute('kind');
    var pts = '0,15 60,15 60,0 100,25 60,50 60,35 0,35';
    var flip = kind === 'arrow-left' ? ' transform="translate(100,0) scale(-1,1)"' : '';
    slides.forEach(function (s) { s.classList.add('on'); });
    var fill = getComputedStyle(el).backgroundColor;
    slides.forEach(function (s) { s.classList.remove('on'); });
    el.style.background = 'none';
    el.innerHTML = '<svg viewBox="0 0 100 50" preserveAspectRatio="none"><polygon points="' + pts + '" fill="' + fill + '"' + flip + '/></svg>';
  });

  // Straight connectors with a filled head at the end.
  function arrow(x1, y1, x2, y2) {
    var a = Math.atan2(y2 - y1, x2 - x1), L = 18, W = 8;
    var bx = x2 - L * Math.cos(a), by = y2 - L * Math.sin(a);
    var nx = -Math.sin(a) * W, ny = Math.cos(a) * W;
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + bx + '" y2="' + by + '" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
      '<polygon points="' + x2 + ',' + y2 + ' ' + (bx + nx) + ',' + (by + ny) + ' ' + (bx - nx) + ',' + (by - ny) + '" fill="currentColor"/>';
  }
  document.querySelectorAll('x-connector').forEach(function (el) {
    if (el.hasAttribute('x1')) {
      el.classList.add('abs');
      el.innerHTML = '<svg width="1920" height="1080">' + arrow(+el.getAttribute('x1'), +el.getAttribute('y1'), +el.getAttribute('x2'), +el.getAttribute('y2')) + '</svg>';
    } else {
      slides.forEach(function (s) { s.classList.add('on'); });
      var w = el.offsetWidth, h = el.offsetHeight;
      slides.forEach(function (s) { s.classList.remove('on'); });
      el.innerHTML = '<svg width="' + w + '" height="' + h + '">' + arrow(0, h / 2, w, h / 2) + '</svg>';
    }
  });

  function steps(s) {
    var fr = Array.prototype.slice.call(s.querySelectorAll('.fragment'));
    var idx = fr.filter(function (f) { return f.hasAttribute('data-fragment-index'); });
    var rest = fr.filter(function (f) { return !f.hasAttribute('data-fragment-index'); });
    var groups = {}, keys = [];
    idx.forEach(function (f) { var k = +f.getAttribute('data-fragment-index'); if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(f); });
    keys.sort(function (a, b) { return a - b; });
    return keys.map(function (k) { return groups[k]; }).concat(rest.map(function (f) { return [f]; }));
  }
  function setSteps(s, n) {
    steps(s).forEach(function (g, i) { g.forEach(function (f) { f.classList.toggle('visible', i < n); }); });
    s._step = n;
  }
  function fit() {
    var k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = 'translate(' + (innerWidth - 1920 * k) / 2 + 'px,' + (innerHeight - 1080 * k) / 2 + 'px) scale(' + k + ')';
    stage._k = k;
  }
  function label() { hud.textContent = (cur + 1) + ' / ' + slides.length; if (history.replaceState) history.replaceState(null, '', '#' + (cur + 1)); }
  function clean(s) { s.className = s.className.replace(/\bt-[a-z-]+\b/g, '').replace(/\s+/g, ' ').trim(); }

  function show(n, back, instant) {
    if (n < 0 || n >= slides.length || n === cur || busy) return;
    var from = slides[cur], to = slides[n];
    setSteps(to, back ? steps(to).length : 0);
    var kind = instant || !from ? 'none' : (back ? to : from).getAttribute('data-transition') || 'fade';
    cur = n; label();
    if (kind === 'none') { if (from) from.classList.remove('on'); to.classList.add('on'); return; }
    if (kind === 'magic') {
      var rects = {};
      from.querySelectorAll('[id]').forEach(function (e) { rects[e.id] = e.getBoundingClientRect(); });
      from.classList.remove('on'); to.classList.add('on');
      var k = stage._k || 1, matched = [];
      to.querySelectorAll('[id]').forEach(function (e) {
        var a = rects[e.id]; if (!a) return;
        var b = e.getBoundingClientRect(); matched.push(e);
        e.animate([{ transformOrigin: '0 0', transform: 'translate(' + (a.left - b.left) / k + 'px,' + (a.top - b.top) / k + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')' },
          { transformOrigin: '0 0', transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,.7,.2,1)' });
      });
      Array.prototype.forEach.call(to.children, function (c) {
        if (matched.indexOf(c) >= 0 || c.tagName === 'ASIDE') return;
        c.classList.add('m-fade');
        setTimeout(function () { c.classList.remove('m-fade'); }, 600);
      });
      return;
    }
    busy = true;
    var tin = kind === 'push' ? (back ? 't-pushb-in' : 't-push-in') : 't-fade-in';
    var tout = kind === 'push' ? (back ? 't-pushb-out' : 't-push-out') : 't-fade-out';
    to.classList.add('on', 'top', tin); from.classList.add(tout);
    setTimeout(function () { from.classList.remove('on'); clean(from); clean(to); to.classList.remove('top'); busy = false; }, kind === 'push' ? 620 : 470);
  }
  function next() {
    var s = slides[cur], st = steps(s);
    if (s._step < st.length) { setSteps(s, s._step + 1); return; }
    show(cur + 1, false);
  }
  function prev() {
    var s = slides[cur];
    if (s._step > 0) { setSteps(s, s._step - 1); return; }
    show(cur - 1, true);
  }
  addEventListener('resize', fit);
  addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'Enter' || k === 'ArrowDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace' || k === 'ArrowUp') { e.preventDefault(); prev(); }
    else if (k === 'Home') show(0, true, true);
    else if (k === 'End') show(slides.length - 1, false, true);
    else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); }
  });
  addEventListener('click', function (e) { if (e.clientX < innerWidth * 0.25) prev(); else next(); });
  addEventListener('hashchange', function () { var n = parseInt(location.hash.slice(1), 10); if (n >= 1 && n <= slides.length && n - 1 !== cur) show(n - 1, false, true); });
  fit();
  var start = parseInt(location.hash.slice(1), 10);
  show(start >= 1 && start <= slides.length ? start - 1 : 0, false, true);
})();
