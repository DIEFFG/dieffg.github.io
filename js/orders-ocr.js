/* RECON Orders: upload an order (PDF or photo), read it in the browser (PDF text, or OCR for scans and photos),
   suggest a title / reference / date / main subjects / summary, and list, search and download orders.
   The OCR engine (Tesseract) and the PDF reader load only when someone presses "Read and summarise". Nothing is sent
   to any outside service: the reading happens on the user's own device. */
(function () {
  'use strict';
  var BASE = new URL('js/vendor/ocr/', document.baseURI).href;
  var MAX_BYTES = 6 * 1024 * 1024, MAX_TEXT_PAGES = 30, MAX_OCR_PAGES = 10;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return (window.escapeHtml ? window.escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; })); };
  var api = function (a, args) { return window.reconApi.call(a, args || []); };
  var toast = function (m, t) { if (window.showToast) window.showToast(m, t || 'info'); };

  var libs = {}, workerP = null, curProgress = null;
  var st = { prepared: null, text: '', method: '', editId: '', orders: [], timer: null, busy: false };

  function loadScript(src) {
    if (libs[src]) return libs[src];
    libs[src] = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete libs[src]; no(new Error('Could not load the reader. Check your connection and try again.')); }; document.head.appendChild(s); });
    return libs[src];
  }
  function pdfLib() { return loadScript(BASE + 'pdf.min.js').then(function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.js'; return window.pdfjsLib; }); }
  function ocrWorker() {
    if (!workerP) workerP = loadScript(BASE + 'tesseract.min.js').then(function () {
      return window.Tesseract.createWorker('eng', 1, { workerPath: BASE + 'worker.min.js', corePath: BASE, langPath: BASE, gzip: true, logger: function (m) { if (curProgress && m.status === 'recognizing text') curProgress(m.progress); } });
    }).catch(function (e) { workerP = null; throw e; });
    return workerP;
  }

  // ---------- progress ----------
  function setMsg(t, kind) { var el = $('ordScanMsg'); if (el) { el.textContent = t || ''; el.className = 'ord-msg' + (kind ? ' ord-' + kind : ''); } }
  function setBar(p) { var el = $('ordBar'); if (el) { el.style.width = Math.max(0, Math.min(100, Math.round(p * 100))) + '%'; el.parentNode.style.display = p > 0 && p < 1 ? '' : 'none'; } }

  // ---------- reading the file ----------
  function readB64(blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = function () { no(new Error('Could not read the file.')); }; r.readAsDataURL(blob); }); }
  function loadImage(file) {
    return new Promise(function (ok, no) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); ok(im); }; im.onerror = function () { URL.revokeObjectURL(u); no(new Error('That image could not be opened.')); }; im.src = u; });
  }
  function toCanvas(im, maxSide) {
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, maxSide / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c;
  }
  function recognise(canvas, label) {
    setMsg(label); return ocrWorker().then(function (w) { return w.recognize(canvas); }).then(function (r) { return r.data; });
  }
  function pageText(tc) {
    var out = '', lastY = null;
    tc.items.forEach(function (it) {
      if (!it.str && !it.hasEOL) return; var y = it.transform ? Math.round(it.transform[5]) : 0;
      if (lastY !== null && Math.abs(y - lastY) > 3) out += '\n'; else if (out && !/[\s\n]$/.test(out) && it.str && !/^\s/.test(it.str)) out += ' ';
      out += it.str; lastY = y; if (it.hasEOL) { out += '\n'; lastY = null; }
    });
    return out;
  }
  /** Reads a PDF: real text when it has it, OCR for scanned pages. */
  function readPdf(file) {
    return Promise.all([pdfLib(), file.arrayBuffer()]).then(function (v) {
      return v[0].getDocument({ data: v[1] }).promise;
    }).then(function (pdf) {
      var n = Math.min(pdf.numPages, MAX_TEXT_PAGES), texts = [], ocrPages = 0, usedOcr = false, chain = Promise.resolve();
      for (var p = 1; p <= n; p++) (function (p) {
        chain = chain.then(function () {
          setBar((p - 1) / n); setMsg('Reading page ' + p + ' of ' + n + '...');
          return pdf.getPage(p).then(function (page) {
            return page.getTextContent().then(function (tc) {
              var t = pageText(tc);
              if (t.replace(/\s/g, '').length >= 60) { texts.push(t); return; }
              if (ocrPages >= MAX_OCR_PAGES) return;
              ocrPages++; usedOcr = true;
              var vp = page.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
              curProgress = function (x) { setBar((p - 1 + x) / n); };
              return page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () { return recognise(c, 'Page ' + p + ' of ' + n + ' is a scan. Reading it (first use downloads the reader)...'); }).then(function (d) { texts.push(d.text); });
            });
          });
        });
      })(p);
      return chain.then(function () { return { text: texts.join('\n\n'), method: usedOcr ? 'ocr' : 'text', pages: pdf.numPages, capped: pdf.numPages > n || ocrPages >= MAX_OCR_PAGES }; });
    });
  }
  function readImage(file) {
    return loadImage(file).then(function (im) {
      var show = toCanvas(im, 2400);
      curProgress = function (x) { setBar(x); };
      return recognise(show, 'Reading the photo (first use downloads the reader)...').then(function (d) {
        return new Promise(function (ok) { show.toBlob(function (b) { ok(b); }, 'image/jpeg', 0.85); }).then(function (blob) {
          return { text: d.text, method: 'ocr', pages: 1, blob: blob, confidence: d.confidence };
        });
      });
    });
  }

  function fillIfEmpty(id, v) { var el = $(id); if (el && v && !String(el.value || '').trim()) el.value = v; }
  function scan() {
    var f = $('orderFile') && $('orderFile').files[0];
    if (!f) { setMsg('Choose the order file first.', 'bad'); return; }
    if (st.busy) return;
    var isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name), isImg = /^image\//.test(f.type);
    if (!isPdf && !isImg) { setMsg('Use a PDF, PNG, JPG or WebP file.', 'bad'); return; }
    st.busy = true; st.prepared = null; st.text = ''; $('ordScanBtn').disabled = true; setBar(0.02); setMsg('Starting...');
    var job = isPdf ? readPdf(f) : readImage(f);
    job.then(function (res) {
      st.text = res.text || ''; st.method = res.method;
      if (isPdf) {
        if (f.size > MAX_BYTES) { st.prepared = null; setMsg('The PDF is over 6 MB so it cannot be stored here. The summary below can still be saved; paste a link to the file instead.', 'bad'); }
        else return readB64(f).then(function (b) { st.prepared = { name: f.name, mime: 'application/pdf', data: b }; });
      } else {
        if (res.blob.size > MAX_BYTES) { setMsg('That photo is still over 6 MB after shrinking it.', 'bad'); }
        else return readB64(res.blob).then(function (b) { st.prepared = { name: f.name.replace(/\.[A-Za-z0-9]+$/, '') + '.jpg', mime: 'image/jpeg', data: b }; });
      }
    }).then(function () {
      var a = window.reconOrderSummary.analyse(st.text); setBar(1);
      if (a.confidence === 'none') { setMsg('Very little text could be read from that file. Fill in the details yourself, or try a clearer scan.', 'bad'); return; }
      fillIfEmpty('orderTitle', a.title); fillIfEmpty('orderRefNumber', a.refNumber); fillIfEmpty('orderEffectiveDate', a.effectiveDate || a.date); fillIfEmpty('orderIssuedBy', a.issuedBy);
      var ty = $('orderType'); if (ty && !ty.value && a.orderType) ty.value = a.orderType;
      $('orderSummary').value = a.summary; $('orderSubjects').value = a.subjects.join(', ');
      setMsg((a.confidence === 'low' ? 'Only a little text was found, so check this carefully. ' : 'Done. ') + 'The suggestions below come from the order itself. Please check them before saving' + (st.method === 'ocr' ? ' (scanned text can contain reading mistakes).' : '.'), a.confidence === 'low' ? 'warn' : 'ok');
    }).catch(function (e) { setBar(0); setMsg(e && e.message ? e.message : 'Could not read that file.', 'bad'); })
      .then(function () { st.busy = false; curProgress = null; var b = $('ordScanBtn'); if (b) b.disabled = false; });
  }

  // ---------- form ----------
  function openForm(id) {
    var form = $('orderForm'); form.reset(); st.prepared = null; st.text = ''; st.editId = id || ''; setMsg(''); setBar(0);
    $('orderEditId').value = st.editId; $('orderModalTitle').textContent = id ? 'Edit Order' : 'Add Order'; $('ordScan').style.display = id ? 'none' : '';
    if (id) {
      var o = st.orders.filter(function (x) { return x.id === id; })[0] || {};
      $('orderTitle').value = o.title || ''; $('orderType').value = o.order_type || ''; $('orderRefNumber').value = o.reference_number || ''; $('orderEffectiveDate').value = o.effective_date || '';
      $('orderIssuedBy').value = o.issued_by || ''; $('orderDescription').value = o.description || ''; $('orderFileUrl').value = o.file_url || ''; $('orderSummary').value = o.summary || ''; $('orderSubjects').value = (o.subjects || []).join(', ');
    }
    window.openModal('orderModal');
  }
  function save() {
    var d = { title: $('orderTitle').value.trim(), orderType: $('orderType').value, refNumber: $('orderRefNumber').value, effectiveDate: $('orderEffectiveDate').value, issuedBy: $('orderIssuedBy').value, description: $('orderDescription').value,
              fileUrl: $('orderFileUrl').value, summary: $('orderSummary').value, subjects: $('orderSubjects').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean) };
    if (!d.title) { toast('Please enter a title', 'error'); return; }
    if (st.busy) { toast('Wait for the scan to finish first', 'error'); return; }
    var edit = st.editId; if (edit) d.id = edit; else { if (st.prepared) d.file = st.prepared; if (st.text) d.ocrText = st.text; }
    if (window.showLoading) window.showLoading();
    api(edit ? 'orderUpdate' : 'orderAdd', [d]).then(function (r) {
      if (window.hideLoading) window.hideLoading();
      if (!r || !r.success) { toast((r && r.message) || 'Could not save the order', 'error'); return; }
      toast(edit ? 'Order updated' : 'Order added', 'success'); window.closeModal('orderModal'); load();
    }).catch(function (e) { if (window.hideLoading) window.hideLoading(); toast('Error: ' + (e && e.message || e), 'error'); });
  }

  // ---------- list, search, download ----------
  function load(q) {
    var grid = $('ordersGrid'); if (!grid) { if (window.hideLoading) window.hideLoading(); return; }
    var query = q === undefined ? (($('ordSearch') && $('ordSearch').value) || '') : q;
    api('orderList', [{ q: query }]).then(function (r) {
      if (window.hideLoading) window.hideLoading();
      st.orders = (r && r.orders) || []; render(query, r && r.authed);
    }).catch(function () { if (window.hideLoading) window.hideLoading(); grid.innerHTML = '<div class="empty-state"><i class="fas fa-gavel"></i><h3>Could not load orders</h3></div>'; });
  }
  function render(q, authed) {
    var grid = $('ordersGrid'), list = st.orders, canEdit = window.isInstructor && window.isInstructor(), isAd = window.isAdmin && window.isAdmin(), cnt = $('ordCount');
    if (cnt) cnt.textContent = q ? list.length + ' found' : list.length + ' order' + (list.length === 1 ? '' : 's');
    if (!list.length) { grid.innerHTML = '<div class="empty-state"><i class="fas fa-gavel"></i><h3>' + (q ? 'No orders match "' + esc(q) + '"' : 'No Orders Available') + '</h3></div>'; return; }
    var h = '<div class="document-list">';
    list.forEach(function (o) {
      var sub = []; if (o.order_type) sub.push(esc(o.order_type)); if (o.reference_number) sub.push(esc(o.reference_number)); if (o.effective_date) sub.push(esc(o.effective_date)); if (o.issued_by) sub.push('Issued by: ' + esc(o.issued_by));
      var dl = '';
      if (o.hasFile || o.file_url) dl = authed ? (o.file_url && !o.hasFile ? '<a href="' + esc(o.file_url) + '" target="_blank" rel="noopener" class="btn btn-primary btn-sm"><i class="fas fa-download"></i> Open</a>' : '<button class="btn btn-primary btn-sm" data-ord-dl="' + esc(o.id) + '"><i class="fas fa-download"></i> Open</button>') : '<button class="btn btn-outline btn-sm" onclick="redirectToLogin()"><i class="fas fa-lock"></i> Login</button>';
      var chips = (o.subjects || []).map(function (s) { return '<button type="button" class="ord-chip" data-ord-chip="' + esc(s) + '">' + esc(s) + '</button>'; }).join('');
      var body = '';
      if (o.summary) body += '<p class="ord-sum" id="ordSum_' + esc(o.id) + '">' + esc(o.summary) + '</p><button type="button" class="ord-more" data-ord-more="' + esc(o.id) + '">Read more</button>';
      if (chips) body += '<div class="ord-chips">' + chips + '</div>';
      if (o.snippet) body += '<p class="ord-snip"><i class="fas fa-search"></i> ' + esc(o.snippet) + '</p>';
      h += '<div class="document-item ord-item"><div class="document-icon"><i class="fas fa-gavel"></i></div><div class="document-info"><h4>' + esc(o.title) + '</h4><p>' + sub.join(' | ') + '</p>' + body + '</div>' +
        '<div class="document-actions">' + dl + (canEdit ? ' <button class="btn btn-outline btn-sm" data-ord-edit="' + esc(o.id) + '" title="Edit"><i class="fas fa-pen"></i></button>' : '') + (isAd ? ' <button class="btn btn-danger btn-sm" onclick="deleteOrder(\'' + esc(o.id) + '\')"><i class="fas fa-trash"></i></button>' : '') + '</div></div>';
    });
    grid.innerHTML = h + '</div>';
    Array.prototype.forEach.call(grid.querySelectorAll('.ord-sum'), function (p) { if (p.scrollHeight <= p.clientHeight + 2) { var b = p.nextElementSibling; if (b && b.className === 'ord-more') b.style.display = 'none'; } });
  }
  function download(id, btn) {
    if (btn) btn.disabled = true;
    api('orderFileGet', [{ id: id }]).then(function (r) {
      if (btn) btn.disabled = false;
      if (!r || !r.success) { toast((r && r.message) || 'Could not open the file', 'error'); return; }
      var bin = atob(r.data), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u8], { type: r.mime })), a = document.createElement('a'); a.href = url; a.download = r.name || 'order'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }).catch(function (e) { if (btn) btn.disabled = false; toast('Error: ' + (e && e.message || e), 'error'); });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ord-dl],[data-ord-more],[data-ord-chip],[data-ord-edit],#ordScanBtn'); if (!t) return;
    if (t.id === 'ordScanBtn') { scan(); return; }
    if (t.hasAttribute('data-ord-dl')) download(t.getAttribute('data-ord-dl'), t);
    else if (t.hasAttribute('data-ord-more')) { var p = $('ordSum_' + t.getAttribute('data-ord-more')); if (p) { p.classList.toggle('ord-open'); t.textContent = p.classList.contains('ord-open') ? 'Show less' : 'Read more'; } }
    else if (t.hasAttribute('data-ord-chip')) { var s = $('ordSearch'); if (s) { s.value = t.getAttribute('data-ord-chip'); load(); } }
    else if (t.hasAttribute('data-ord-edit')) openForm(t.getAttribute('data-ord-edit'));
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'ordSearch') { clearTimeout(st.timer); st.timer = setTimeout(function () { load(); }, 350); }
  });
  window.reconOrders = { load: load, openForm: openForm, save: save, scan: scan, _state: st };
})();
