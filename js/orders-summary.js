/* RECON Orders: turns the text read from an order (PDF text or OCR) into suggestions:
   title, reference number, date, issued by, order type, main subjects and a short summary.
   It is extractive: it picks out the order's own headings and key sentences. It does not write new text.
   Works in the browser (window.reconOrderSummary) and in Node (module.exports) so it can be tested. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.reconOrderSummary = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STOP = {};
  ('a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just may me more most must my no nor not now of off on once only or other our out over own per same shall she should so some such than that the their them then there these they this those through to too under until up upon us very was we were what when where which while who whom why will with would you your '
    + 'units order orders force cadet cadets ttcf trinidad tobago para paragraph annex annexes ref reference date dated subject copy distribution signed page pages please ensure following above below within without shall thereof herein hereby hereof thereafter '
    + 'january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday').split(' ').forEach(function (w) { if (w) STOP[w] = 1; });

  var GENERIC_HEADINGS = /^(purpose|aim|references?|general|annex(es)?|appendix|distribution|signed|summary|introduction|background|situation|mission|execution|administration|command|signal|notes?|enclosures?|authority|cancellation|copy to|for information|contents?)$/i;
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) {
    y = +y; m = +m; d = +d; if (y < 100) y += 2000;
    if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    return y + '-' + pad(m) + '-' + pad(d);
  }
  /** All dates found in a piece of text, in order: [{iso, index}] */
  function findDates(s) {
    var out = [], m, re;
    re = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?,?\s+(\d{4})\b/gi;
    while ((m = re.exec(s))) { var v = iso(m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], m[1]); if (v) out.push({ iso: v, index: m.index }); }
    re = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/gi;
    while ((m = re.exec(s))) { var v2 = iso(m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], m[2]); if (v2) out.push({ iso: v2, index: m.index }); }
    re = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/g;   // day first, as used in Trinidad and Tobago
    while ((m = re.exec(s))) { var v3 = iso(m[3], m[2], m[1]); if (v3) out.push({ iso: v3, index: m.index }); }
    re = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;
    while ((m = re.exec(s))) { var v4 = iso(m[1], m[2], m[3]); if (v4) out.push({ iso: v4, index: m.index }); }
    return out.sort(function (a, b) { return a.index - b.index; });
  }

  function normalise(text) {
    return String(text || '').replace(/\r/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/([A-Za-z])-\n(?=[a-z])/g, '$1').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }
  function lineList(text) {
    return text.split('\n').map(function (l) { return l.trim(); }).filter(function (l) {
      if (l.length < 3) return false; var letters = (l.match(/[A-Za-z0-9]/g) || []).length; return letters / l.length > 0.5;
    });
  }
  function words(s) { return (s.match(/[A-Za-z][A-Za-z'\-]*/g) || []); }
  function isCaps(l) { var w = words(l); if (w.length < 2 || w.length > 14) return false; var letters = l.replace(/[^A-Za-z]/g, ''); return letters.length >= 6 && letters === letters.toUpperCase(); }
  function titleCase(s) {
    return s.toLowerCase().replace(/\b([a-z])([a-z']*)/g, function (m, a, b) { return /^(and|of|the|for|to|in|on|at|a|an|or|by)$/.test(m) ? m : a.toUpperCase() + b; })
      .replace(/^([a-z])/, function (c) { return c.toUpperCase(); }).replace(/\b(Ttcf|Hq|Wo|Nco|Ncos|Pt|Ro|Sop|Sops)\b/g, function (m) { return m.toUpperCase(); });
  }
  function tidy(s) { return s.replace(/\s+/g, ' ').replace(/^[\s:\-\u2013.]+|[\s:\-\u2013.,;]+$/g, '').trim(); }

  function detectType(head) {
    if (/warning\s+order/i.test(head)) return 'Warning Orders';
    if (/admin(istrative|istration)?\s+instruction/i.test(head)) return 'Admin Instructions';
    if (/operation(al|s)\s+(update|order|instruction)/i.test(head)) return 'Operational Updates';
    if (/(force'?s?|standing|general|routine)\s+orders?/i.test(head) || /\border\s+(no|number)/i.test(head)) return "Force's Orders";
    return '';
  }
  function detectRef(lines) {
    var head = lines.slice(0, 40).join('\n'), m;
    var labelled = /(?:ref(?:erence)?|order|serial|file|our\s+ref)\s*(?:no\.?|number|#)?\s*[:.\-]?\s*([A-Z0-9][A-Z0-9\/\-.]{2,26})/gi;
    while ((m = labelled.exec(head))) { var c = m[1].replace(/[.\-\/]+$/, ''); if (/\d/.test(c) && !/^(20\d{2}|19\d{2})$/.test(c) && /[A-Za-z\/\-]/.test(c) || /^\d{1,3}\/\d{4}$/.test(c)) return c; }
    var tok = head.match(/\b([A-Z]{1,6}[\/\-]\d{1,4}(?:[\/\-]\d{1,4})+[A-Z]?)\b/) || head.match(/\b((?:[A-Z]{1,4}[\/\-])?\d{1,3}\/(?:19|20)\d{2})\b/) || head.match(/\b((?:[A-Z]{1,4}-)?(?:19|20)\d{2}[\/\-]\d{1,4})\b/);
    return tok ? tok[1] : '';
  }
  function detectDate(lines, text) {
    var head = lines.slice(0, 40).join('\n'), eff = /effective(?:\s+date)?(?:\s+from)?\s*[:\-]?\s*([^\n]{0,40})/i.exec(text), r = { date: '', effective: '' };
    if (eff) { var d = findDates(eff[1]); if (d.length) r.effective = d[0].iso; }
    var lab = /(?:^|\n)\s*(?:date|dated|issued)\s*[:\-]?\s*([^\n]{0,40})/i.exec(head), d2 = lab ? findDates(lab[1]) : [];
    if (d2.length) r.date = d2[0].iso; else { var all = findDates(head); if (all.length) r.date = all[0].iso; }
    return r;
  }
  function detectIssuer(lines) {
    var i, m;
    for (i = 0; i < lines.length; i++) if ((m = /^(?:issued\s+by|from|signed(?:\s+by)?|by\s+order\s+of)\s*[:\-]\s*(.{3,80})$/i.exec(lines[i]))) return tidy(m[1]);
    var tail = lines.slice(-12), rank = /\b(colonel|lt\.?\s*col\.?|lieutenant\s+colonel|major|maj\.?|captain|capt\.?|commandant|commander|brig(adier)?\.?|commissioner|director|officer)\b/i;
    for (i = 0; i < tail.length; i++) if (rank.test(tail[i]) && words(tail[i]).length <= 8 && !/[.:;]$/.test(tail[i].replace(/\.$/, '') === tail[i] ? tail[i] : '') && !/\b(distribution|copy|will|must|shall|are|is)\b/i.test(tail[i])) {
      var nx = tail[i + 1], out = tidy(tail[i]);
      if (nx && words(nx).length <= 5 && !/\d|distribution|copy/i.test(nx) && rank.test(nx) && out.toLowerCase().indexOf(nx.toLowerCase()) < 0) out += ', ' + tidy(nx);
      return out;
    }
    return '';
  }
  function detectTitle(lines) {
    var i, m, head = lines.slice(0, 40);
    for (i = 0; i < head.length; i++) if ((m = /^(?:subject|re|heading|title)\s*[:\-]\s*(.*)$/i.exec(head[i]))) {
      var t = m[1], j = i + 1;
      while (j < head.length && j < i + 3 && t.length >= 45 && head[j].length <= 45 && !/[.!?]$/.test(t) && !/^\d+[.)]\s/.test(head[j]) && !/^(date|ref|from|to|purpose|effective|issued)\b/i.test(head[j]) && !/^[A-Z][A-Za-z ]{0,25}:/.test(head[j]) && !/^[A-Z][A-Z ]{3,25}$/.test(head[j]) || (j === i + 1 && /^\d{4}$/.test(head[j]))) { t += ' ' + head[j]; j++; }
      if (tidy(t).length >= 6) return isCaps(tidy(t)) ? titleCase(tidy(t)) : tidy(t);
    }
    var skip = /^(republic|government|trinidad|ministry|office|headquarters|confidential|restricted|secret|unclassified|page|date|ref|serial|from|to|copy|distribution)\b|cadet\s+force\s*$/i;
    for (i = 0; i < Math.min(head.length, 14); i++) if (isCaps(head[i]) && !skip.test(head[i]) && !/\b(order\s+no|ref)\b/i.test(head[i]) && words(head[i]).length >= 3) return titleCase(tidy(head[i]));
    for (i = 0; i < Math.min(head.length, 10); i++) if (!skip.test(head[i]) && head[i].length >= 12 && head[i].length <= 120 && !/\d{4}\s*$/.test(head[i])) return tidy(head[i]);
    return '';
  }
  function headingsOf(lines, title) {
    var out = [], seen = {}, tl = (title || '').toLowerCase();
    lines.forEach(function (l) {
      var m = /^(?:para(?:graph)?\.?\s*)?(\d{1,2}|[A-Z])[.)]\s+([A-Z][A-Za-z0-9 ,&'\/\-]{3,70})$/.exec(l), h = '';
      if (m && (isCaps(m[2]) || /^[A-Z][a-z]+(?: [A-Za-z]+){0,6}$/.test(m[2]))) h = m[2];
      else if (isCaps(l) && l.length <= 70) h = l.replace(/^[\dA-Z][.)]\s+/, '');
      else if (/^[A-Z][A-Za-z ,&'\/\-]{4,60}:$/.test(l)) h = l.slice(0, -1);
      h = tidy(h); if (!h || GENERIC_HEADINGS.test(h) || /^(page\s+\d|\d+)$/i.test(h) || /\b(cadet force|order\s+no|instruction\s+no|warning order|operational update|republic|ministry|headquarters)\b/i.test(h) || /^(subject|re|ref|reference|date|from|to)\b\s*[:\-]/i.test(h)) return;
      if (tl && tl.indexOf(h.toLowerCase()) >= 0) return;
      var k = h.toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(isCaps(h) ? titleCase(h) : h); }
    });
    return out;
  }
  function sentencesOf(text) {
    var meta = /^(?:(?:date|ref|reference|serial|file|subject|re|from|to|issued by|effective|signed|distribution|copy to)\s*[:\-]|dated\b|page\s+\d|distribution\b|copy to\b|signed\b)/i;
    var body = lineList(text).filter(function (l) { return !meta.test(l) && !(l.length <= 30 && !/[.!?:;,]$/.test(l)) && !isCaps(l) && !(/^(\d{1,2}|[A-Z])[.)]\s+[A-Z][A-Za-z ,&'\/\-]{2,40}$/.test(l)) && !/^(Lt|Col|Maj|Capt|Brig)\b\.?[^.]{0,40}$/.test(l); })
      .map(function (l) { return l.replace(/^(\d{1,2}|[a-z])[.)]\s+/, ''); }).join(' ');
    return body.split(/(?<=[.!?])\s+(?=[A-Z0-9(])/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return x.length >= 40 && x.length <= 340 && words(x).length >= 7; });
  }

  function analyse(rawText) {
    var text = normalise(rawText), lines = lineList(text), res = { title: '', refNumber: '', date: '', effectiveDate: '', issuedBy: '', orderType: '', subjects: [], summary: '', wordCount: words(text).length, confidence: 'ok' };
    if (res.wordCount < 25) { res.confidence = 'none'; res.summary = ''; return res; }
    var head = lines.slice(0, 30).join('\n');
    res.orderType = detectType(head); res.refNumber = detectRef(lines); res.title = detectTitle(lines);
    var dt = detectDate(lines, text); res.date = dt.date; res.effectiveDate = dt.effective || dt.date; res.issuedBy = detectIssuer(lines);
    var heads = headingsOf(lines, res.title);

    // word and phrase frequencies
    var tf = {}, bi = {}, titleWords = {}, headWords = {};
    words(res.title).forEach(function (w) { titleWords[w.toLowerCase()] = 1; });
    heads.forEach(function (h) { words(h).forEach(function (w) { headWords[w.toLowerCase()] = 1; }); });
    lines.forEach(function (l) {
      var prev = '';
      words(l).forEach(function (w) {
        var k = w.toLowerCase().replace(/'s$/, '');
        if (k.length < 4 && !(w === w.toUpperCase() && w.length >= 2 && w.length <= 5)) { prev = ''; return; }
        if (STOP[k]) { prev = ''; return; }
        tf[k] = (tf[k] || 0) + 1; if (prev) bi[prev + ' ' + k] = (bi[prev + ' ' + k] || 0) + 1; prev = k;
      });
    });
    var used = {}, subjects = [];
    heads.slice(0, 5).forEach(function (h) { subjects.push(h.length > 50 ? h.slice(0, 47) + '...' : h); words(h).forEach(function (w) { used[w.toLowerCase()] = 1; }); });
    var cands = [];
    Object.keys(bi).forEach(function (k) { if (bi[k] >= 2) cands.push({ t: k, s: bi[k] * 3 + (titleWords[k.split(' ')[0]] ? 2 : 0) }); });
    Object.keys(tf).forEach(function (k) { if (tf[k] >= 3) cands.push({ t: k, s: tf[k] + (titleWords[k] ? 4 : 0) + (headWords[k] ? 2 : 0) }); });
    cands.sort(function (a, b) { return b.s - a.s; });
    for (var i = 0; i < cands.length && subjects.length < 7; i++) {
      var ws = cands[i].t.split(' '); if (ws.length > 1 ? ws.some(function (w) { return used[w]; }) : used[ws[0]]) continue;
      subjects.push(titleCase(cands[i].t)); ws.forEach(function (w) { used[w] = 1; });
    }
    res.subjects = subjects.slice(0, 7);

    // summary: the best few sentences, kept in document order
    var sents = sentencesOf(text), n = sents.length;
    var scored = sents.map(function (s, idx) {
      var ws = words(s).map(function (w) { return w.toLowerCase(); }).filter(function (w) { return !STOP[w] && w.length >= 4; }), sc = 0;
      ws.forEach(function (w) { sc += (tf[w] || 0) + (titleWords[w] ? 3 : 0); });
      sc = ws.length ? sc / Math.sqrt(ws.length) : 0;
      if (idx < Math.max(3, n * 0.3)) sc *= 1.25;
      if (/\b(purpose|intent|aim|inform|announce|effective|will be held|is to|are to|must|shall|required|deadline|no later than|by \d)/i.test(s)) sc *= 1.3;
      if (/\b(distribution|copy to|signed|yours|page \d|annex [a-z]\b)/i.test(s)) sc *= 0.2;
      if (/^(the purpose|this order|the aim|this instruction)/i.test(s)) sc += 100;
      return { s: s, i: idx, sc: sc };
    });
    var pick = scored.slice().sort(function (a, b) { return b.sc - a.sc; }).slice(0, 3).sort(function (a, b) { return a.i - b.i; }), sum = pick.map(function (p) { return p.s; }).join(' ');
    if (sum.length > 520) sum = sum.slice(0, 517).replace(/\s+\S*$/, '') + '...';
    res.summary = sum;
    if (res.wordCount < 80 || !sum) res.confidence = 'low';
    return res;
  }
  return { analyse: analyse, findDates: findDates, normalise: normalise };
});
