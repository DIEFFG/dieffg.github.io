/* gallery.js - members-only photo gallery for the church app.
   Photos are private: they live in the church's Google Drive and are sent by the Apps Script only to signed-in members.
   Nothing here is shown to visitors who are not signed in. Loaded after ui.js. */
(function () {
  'use strict';
  var A = window.ChurchApi;
  if (!A) return;
  var $ = function (id) { return document.getElementById(id); };
  var photos = [], albums = [], loadedAt = 0, openAlbumName = null, loading = false;
  var blobs = {}, pending = {}, queue = [], active = 0, MAXPAR = 3;
  var viewerList = [], viewerIdx = 0, lastFocus = null, io = null;

  function signedIn() { return !!(A.configured && A.session()); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icons() { try { lucide.createIcons(); } catch (e) { /* ignore */ } }
  function fmt(d) { if (!d) return ''; try { return window.formatDate ? formatDate(d) : d; } catch (e) { return d; } }

  // ---------- one-time page, link and viewer ----------
  function build() {
    if ($('page-gallery')) return;
    var css = document.createElement('style');
    css.textContent =
      '.mg-note{color:var(--gray-600,#555);margin:0 0 20px;max-width:640px;line-height:1.6}' +
      '.mg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}' +
      '.mg-card{display:flex;flex-direction:column;background:#fff;border:1px solid rgba(0,0,0,.08);border-radius:14px;overflow:hidden;cursor:pointer;padding:0;text-align:left;font:inherit;color:inherit;transition:transform .2s,box-shadow .2s}' +
      '.mg-card:hover,.mg-card:focus-visible{transform:translateY(-3px);box-shadow:0 10px 24px rgba(0,0,0,.12)}' +
      '.mg-card:focus-visible,.mg-thumb:focus-visible{outline:3px solid var(--purple-main,#5b2a86);outline-offset:2px}' +
      '.mg-img{position:relative;aspect-ratio:4/3;background:#ece9f1;overflow:hidden;display:block}' +
      '.mg-img img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.mg-img .mg-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;color:#8a8494;text-align:center;padding:8px}' +
      '.mg-txt{padding:12px 14px;flex:1}.mg-txt strong{display:block;font-size:16px;line-height:1.3}.mg-txt span{display:block;font-size:13px;color:var(--gray-500,#777);margin-top:3px}' +
      '.mg-back{display:inline-flex;align-items:center;gap:6px;margin:0 0 14px;background:none;border:0;font:inherit;font-weight:600;color:var(--purple-main,#5b2a86);cursor:pointer;padding:6px 0}' +
      '.mg-thumb{padding:0;border:0;background:#ece9f1;border-radius:10px;overflow:hidden;cursor:pointer;aspect-ratio:1/1;position:relative;display:block}' +
      '.mg-thumb img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.mg-grid.photos{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
      '.mg-state{padding:36px 8px;color:var(--gray-600,#555);text-align:center}.mg-state button{margin-top:14px}' +
      '#mgViewer{position:fixed;inset:0;z-index:5000;background:rgba(10,8,16,.97);display:none;flex-direction:column;align-items:center;justify-content:center;color:#fff}' +
      '#mgViewer.open{display:flex}' +
      '#mgViewer .mg-stage{flex:1;width:100%;display:flex;align-items:center;justify-content:center;min-height:0;padding:56px 56px 8px;position:relative}' +
      '#mgViewer img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px}' +
      '#mgViewer .mg-cap{padding:6px 20px 18px;text-align:center;max-width:720px;font-size:15px;line-height:1.5;min-height:48px}' +
      '#mgViewer .mg-cap small{display:block;opacity:.7;margin-top:2px}' +
      '#mgViewer button.mg-ctl{position:absolute;background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:50%;width:46px;height:46px;font-size:24px;line-height:1;cursor:pointer}' +
      '#mgViewer button.mg-ctl:hover,#mgViewer button.mg-ctl:focus-visible{background:rgba(255,255,255,.3);outline:2px solid #fff}' +
      '#mgViewer .mg-x{top:12px;right:12px}#mgViewer .mg-prev{left:8px;top:50%;margin-top:-23px}#mgViewer .mg-next{right:8px;top:50%;margin-top:-23px}' +
      '#mgViewer .mg-count{position:absolute;top:22px;left:16px;font-size:14px;opacity:.8}' +
      '#mgViewer .mg-busy{position:absolute;font-size:14px;opacity:.8}' +
      '@media (max-width:600px){#mgViewer .mg-stage{padding:56px 6px 6px}.mg-grid{grid-template-columns:repeat(2,1fr);gap:10px}.mg-grid.photos{grid-template-columns:repeat(3,1fr);gap:6px}}';
    document.head.appendChild(css);

    var main = document.querySelector('.main-content');
    if (main) {
      var page = el('div', 'page'); page.id = 'page-gallery';
      page.innerHTML = '<section class="section" style="padding-top:120px"><div class="container">' +
        '<div class="section-header"><div class="section-label"><i data-lucide="lock"></i> Members only</div><h2 class="section-title">Photo Gallery</h2></div>' +
        '<div id="mgBody"></div></div></section>';
      main.appendChild(page);
    }
    var nav = $('memberNav');
    if (nav && nav.parentNode) {
      var a = el('a', 'nav-link', 'Gallery'); a.setAttribute('data-page', 'gallery'); a.style.display = 'none'; a.id = 'mgNavLink';
      a.setAttribute('onclick', "showPage('gallery')"); a.setAttribute('role', 'link'); a.tabIndex = 0;
      a.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.showPage('gallery'); } });
      nav.parentNode.insertBefore(a, nav);
    }
    var v = el('div'); v.id = 'mgViewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Photo viewer');
    v.innerHTML = '<span class="mg-count" id="mgCount" aria-live="polite"></span>' +
      '<button type="button" class="mg-ctl mg-x" aria-label="Close">&times;</button>' +
      '<div class="mg-stage"><button type="button" class="mg-ctl mg-prev" aria-label="Previous photo">&#8249;</button>' +
      '<span class="mg-busy" id="mgBusy">Loading...</span><img id="mgImg" alt="">' +
      '<button type="button" class="mg-ctl mg-next" aria-label="Next photo">&#8250;</button></div>' +
      '<div class="mg-cap" id="mgCap"></div>';
    document.body.appendChild(v);
    v.querySelector('.mg-x').onclick = closeViewer;
    v.querySelector('.mg-prev').onclick = function () { step(-1); };
    v.querySelector('.mg-next').onclick = function () { step(1); };
    v.addEventListener('click', function (e) { if (e.target === v || e.target.classList.contains('mg-stage')) closeViewer(); });
    document.addEventListener('keydown', function (e) {
      if (!v.classList.contains('open')) return;
      if (e.key === 'Escape') closeViewer();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'Tab') {
        var f = v.querySelectorAll('button:not([disabled])'), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    var sx = null;
    v.addEventListener('touchstart', function (e) { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    v.addEventListener('touchend', function (e) {
      if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    icons();
  }

  // ---------- picture loading (one at a time from the server, 3 in parallel, remembered while the app is open) ----------
  function pump() {
    while (active < MAXPAR && queue.length) {
      (function (job) {
        active++;
        A.call('getMemberPhoto', [job.id, job.size]).then(function (r) {
          if (!r || !r.success) throw new Error((r && r.message) || 'Could not load this photo.');
          var bin = atob(r.data), arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          var url = URL.createObjectURL(new Blob([arr], { type: r.mime || 'image/jpeg' }));
          blobs[job.key] = url; job.res(url);
        }).catch(function (e) { job.rej(e); }).then(function () { delete pending[job.key]; active--; pump(); });
      })(queue.shift());
    }
  }
  function getPhoto(id, size) {
    var key = size + ':' + id;
    if (blobs[key]) return Promise.resolve(blobs[key]);
    if (pending[key]) return pending[key];
    pending[key] = new Promise(function (res, rej) { queue.push({ key: key, id: id, size: size, res: res, rej: rej }); pump(); });
    return pending[key];
  }
  function paint(box, id, size, alt) {
    var ph = el('span', 'mg-ph', 'Loading...'); box.appendChild(ph);
    getPhoto(id, size).then(function (url) {
      var img = el('img'); img.alt = alt || ''; img.decoding = 'async'; img.src = url; box.appendChild(img); ph.remove();
    }).catch(function (e) { ph.textContent = e && e.network ? 'Offline' : 'Could not load'; });
  }
  function lazy(box, id, size, alt) {
    if (!('IntersectionObserver' in window)) { paint(box, id, size, alt); return; }
    if (!io) io = new IntersectionObserver(function (items) {
      items.forEach(function (it) { if (it.isIntersecting) { io.unobserve(it.target); it.target._go(); } });
    }, { rootMargin: '200px' });
    box._go = function () { paint(box, id, size, alt); };
    io.observe(box);
  }
  function forget() {
    Object.keys(blobs).forEach(function (k) { try { URL.revokeObjectURL(blobs[k]); } catch (e) { /* ignore */ } });
    blobs = {}; pending = {}; queue = []; photos = []; albums = []; loadedAt = 0; openAlbumName = null;
  }

  // ---------- albums ----------
  function group() {
    var map = {}, list = [];
    photos.forEach(function (p) {
      if (!map[p.album]) { map[p.album] = { name: p.album, date: '', photos: [] }; list.push(map[p.album]); }
      var a = map[p.album]; a.photos.push(p); if (p.date && p.date > a.date) a.date = p.date;
    });
    list.sort(function (x, y) { return (y.date || '').localeCompare(x.date || '') || x.name.localeCompare(y.name); });
    albums = list;
  }
  function state(msg, retry) {
    var b = $('mgBody'); b.textContent = '';
    var s = el('div', 'mg-state', msg);
    if (retry) { var btn = el('button', 'btn btn-purple', 'Try again'); btn.type = 'button'; btn.onclick = function () { loadedAt = 0; load(); }; s.appendChild(btn); }
    b.appendChild(s);
  }
  function renderAlbums() {
    openAlbumName = null;
    var b = $('mgBody'); b.textContent = '';
    if (!albums.length) { state('No photos have been added yet. Please check back soon.'); return; }
    b.appendChild(el('p', 'mg-note', 'Photos from our church family. These are for members only, so please do not share them outside the church.'));
    var grid = el('div', 'mg-grid');
    albums.forEach(function (a) {
      var card = el('button', 'mg-card'); card.type = 'button';
      var img = el('span', 'mg-img'); card.appendChild(img);
      var t = el('span', 'mg-txt'); t.appendChild(el('strong', '', a.name));
      t.appendChild(el('span', '', (a.date ? fmt(a.date) + ' \u00b7 ' : '') + a.photos.length + (a.photos.length === 1 ? ' photo' : ' photos')));
      card.appendChild(t);
      card.onclick = function () { renderAlbum(a.name); window.scrollTo(0, 0); };
      grid.appendChild(card); lazy(img, a.photos[0].id, 'thumb', '');
    });
    b.appendChild(grid);
  }
  function renderAlbum(name) {
    var a = albums.filter(function (x) { return x.name === name; })[0]; if (!a) { renderAlbums(); return; }
    openAlbumName = name;
    var b = $('mgBody'); b.textContent = '';
    var back = el('button', 'mg-back', '\u2039 All albums'); back.type = 'button'; back.onclick = function () { renderAlbums(); };
    b.appendChild(back);
    var h = el('h3', '', a.name); h.style.margin = '0 0 4px'; b.appendChild(h);
    b.appendChild(el('p', 'mg-note', (a.date ? fmt(a.date) + ' \u00b7 ' : '') + a.photos.length + (a.photos.length === 1 ? ' photo' : ' photos')));
    var grid = el('div', 'mg-grid photos');
    a.photos.forEach(function (p, i) {
      var t = el('button', 'mg-thumb'); t.type = 'button'; t.setAttribute('aria-label', p.caption || ('Photo ' + (i + 1) + ' of ' + a.photos.length));
      t.onclick = function () { openViewer(a.photos, i); };
      grid.appendChild(t); lazy(t, p.id, 'thumb', p.caption);
    });
    b.appendChild(grid);
  }

  // ---------- viewer ----------
  function openViewer(list, i) {
    viewerList = list; lastFocus = document.activeElement;
    $('mgViewer').classList.add('open'); document.body.style.overflow = 'hidden';
    show(i); $('mgViewer').querySelector('.mg-x').focus();
  }
  function closeViewer() {
    $('mgViewer').classList.remove('open'); document.body.style.overflow = '';
    $('mgImg').removeAttribute('src');
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { /* ignore */ }
  }
  function step(d) { if (viewerList.length > 1) show((viewerIdx + d + viewerList.length) % viewerList.length); }
  function show(i) {
    viewerIdx = i; var p = viewerList[i], img = $('mgImg'), busy = $('mgBusy'), mine = i;
    $('mgCount').textContent = (i + 1) + ' / ' + viewerList.length;
    var cap = $('mgCap'); cap.textContent = '';
    cap.appendChild(document.createTextNode(p.caption || ''));
    if (p.date) cap.appendChild(el('small', '', fmt(p.date)));
    img.alt = p.caption || '';
    var thumb = blobs['thumb:' + p.id], full = blobs['full:' + p.id];
    if (full) { img.src = full; busy.style.display = 'none'; }
    else {
      if (thumb) img.src = thumb; else img.removeAttribute('src');
      busy.style.display = ''; busy.textContent = 'Loading...';
      getPhoto(p.id, 'full').then(function (url) {
        if (viewerIdx !== mine) return; img.src = url; busy.style.display = 'none';
      }).catch(function (e) { if (viewerIdx === mine) busy.textContent = e && e.network ? 'You are offline.' : 'Could not load this photo.'; });
    }
    var nx = viewerList[(i + 1) % viewerList.length]; if (nx && viewerList.length > 1) getPhoto(nx.id, 'full').catch(function () {});
  }

  // ---------- page loading ----------
  function load() {
    var b = $('mgBody'); if (!b) return;
    if (!signedIn()) {
      b.textContent = '';
      var s = el('div', 'mg-state', 'The photo gallery is for church members. Sign in with the email you registered with to see it.');
      var btn = el('button', 'btn btn-purple', 'Member sign in'); btn.type = 'button'; btn.onclick = function () { if (window.openJoinPrompt) openJoinPrompt('signin'); };
      s.appendChild(document.createElement('br')); s.appendChild(btn); b.appendChild(s); return;
    }
    if (loading) return;
    if (albums.length && Date.now() - loadedAt < 120000) { if (openAlbumName) renderAlbum(openAlbumName); else renderAlbums(); return; }
    loading = true; if (!albums.length) state('Loading photos...');
    A.call('getMemberGallery', []).then(function (r) {
      loading = false;
      if (!r || !r.success) { state((r && r.message) || 'Could not load the gallery.', true); return; }
      photos = r.photos || []; loadedAt = Date.now(); group();
      if (openAlbumName && albums.some(function (x) { return x.name === openAlbumName; })) renderAlbum(openAlbumName); else renderAlbums();
    }).catch(function (e) {
      loading = false;
      if (e && e.code === 'auth') { sync(); return; }
      state(e && e.network ? 'You are offline. The gallery needs an internet connection.' : (e && e.message) || 'Could not load the gallery.', true);
    });
  }

  // ---------- show the Gallery link only to signed-in members ----------
  var wasIn = null;
  function sync() {
    var inNow = signedIn(), link = $('mgNavLink');
    if (link) link.style.display = inNow ? '' : 'none';
    if (wasIn && !inNow) {
      closeViewer(); forget();
      var pg = $('page-gallery'); if (pg && pg.classList.contains('active') && window.showPage) showPage('home');
      var b = $('mgBody'); if (b) b.textContent = '';
    }
    wasIn = inNow;
  }

  function init() {
    build();
    var orig = window.showPage;
    if (typeof orig === 'function') window.showPage = function (n) { orig.apply(this, arguments); if (n === 'gallery') load(); };
    var nav = $('memberNav');
    if (nav && window.MutationObserver) new MutationObserver(sync).observe(nav, { childList: true });
    window.addEventListener('church:signedout', function () { setTimeout(sync, 0); });
    sync();
  }
  window.ChurchGallery = { reload: function () { loadedAt = 0; load(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
