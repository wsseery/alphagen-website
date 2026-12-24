/* Bill's side of the instant quotes (/instant-quote/desk/), 2026-12-24.
   A link from an alert text opens one request. The desk key opens the full list.
   Nothing here is secret: without a valid link or key the Worker answers 401. */
(function () {
  'use strict';
  var root = document.getElementById('desk'), API = '/api/instant/desk', key = '', timer = null, listKey = '';
  try { listKey = localStorage.getItem('iq_desk') || sessionStorage.getItem('iq_desk') || ''; } catch (e) { /* private window: ask each time */ }

  function el(tag, props) {
    var n = document.createElement(tag), k;
    for (k in props || {}) {
      if (k === 'text') n.textContent = props[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else if (props[k] === true) n.setAttribute(k, '');
      else if (props[k] !== false && props[k] != null) n.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function money(n) { return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function when(t) { return new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function words(s) { return s.replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }
  function shown(p) { return p.kind === 'estimate' ? money(p.low) + ' to ' + money(p.high) : 'No online price'; }
  function call(path, body) {
    return fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (b) { b.status_code = res.status; return b; }); });
  }
  var FACTS = { work: 'What they do', rebuild: 'Cost to rebuild', year: 'Year built', roof: 'Roof replaced', east: 'Side of I-95', use: 'Used as', zone: 'Flood zone', water: 'On the water', floods: 'Ever flooded',
    sqft: 'Square feet', leases: 'Tenants insure and name owner', building: 'Building value', subs: 'Uses subcontractors', contents: 'Equipment and stock', tenure: 'Space', records: 'Customer records',
    mfa: 'Email needs a second step', incidents: 'Cyber incident, three years', young: 'Driver under 25', start: 'Wants it to start', claims: 'Claims, five years' };
  var NAMES = { sms: 'Texts to your phone', email: 'Emails to you', sheet: 'Tracker sheet' };
  function stuckBox(rows) {
    if (!rows.length) return null;
    return el('div', { 'class': 'ag-message iq-stuck' }, rows.map(function (s) { return el('p', { text: NAMES[s.channel] + ' not going through. ' + (s.error || s.last_error || '') }); }));
  }

  function signIn(msg) {
    clearTimeout(timer);
    var form = el('form', { 'class': 'ag-form', novalidate: true, 'data-ag-secure': 'desk' }, el('h1', { text: 'Quote desk' }), msg ? el('p', { 'class': 'ag-message', role: 'alert', text: msg }) : null,
      el('div', { 'class': 'ag-field' }, el('label', { 'for': 'desk-key', text: 'Desk key' }), el('input', { id: 'desk-key', name: 'key', type: 'password', autocomplete: 'current-password' })),
      el('div', { 'class': 'ag-check' }, el('input', { type: 'checkbox', id: 'desk-keep', name: 'keep' }), el('label', { 'for': 'desk-keep', text: 'Keep me signed in on this device' })),
      el('button', { type: 'submit', 'class': 'btn btn-primary btn-block', text: 'Open the desk' }));
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      listKey = form.elements.key.value.trim();
      try { (form.elements.keep.checked ? localStorage : sessionStorage).setItem('iq_desk', listKey); } catch (err) { /* works for this visit */ }
      list();
    });
    root.replaceChildren(form);
  }

  function list() {
    clearTimeout(timer);
    key = listKey;
    if (!key) return signIn();
    call('/list').then(function (b) {
      if (b.status_code === 401) { listKey = ''; try { localStorage.removeItem('iq_desk'); sessionStorage.removeItem('iq_desk'); } catch (e) { /* nothing kept */ } return signIn('That key did not work.'); }
      if (!b.ok) throw b;
      root.replaceChildren(el('h1', { text: 'Quote desk' }), stuckBox(b.stuck) || '', b.requests.length ? el('div', { 'class': 'iq-list' }, b.requests.map(function (r) {
        return el('a', { href: '#' + r.id, 'class': 'iq-row' + (r.last_sender === 'client' ? ' iq-waiting' : '') }, el('strong', { text: r.name + (r.company ? ', ' + r.company : '') }),
          el('span', { text: r.label + ' \u00b7 ' + shown(r.price) }), el('span', { text: words(r.status) + ' \u00b7 ' + when(r.created_at) + (r.last_sender === 'client' ? ' \u00b7 waiting for your reply' : '') }));
      })) : el('p', { text: 'No requests yet. They appear here as soon as someone asks for a price.' }));
      timer = setTimeout(list, 20000);
    }).catch(function () { root.replaceChildren(el('p', { 'class': 'ag-message', text: 'The desk did not load. Trying again.' })); timer = setTimeout(list, 5000); });
  }

  function item(id) {
    clearTimeout(timer);
    var built = false, after = 0, last = '', head = el('div'), side = el('div'), log = el('ol', { 'class': 'iq-log', 'aria-label': 'Messages' }), note = el('p', { 'class': 'iq-warn', role: 'status', hidden: true });
    function say(t) { note.textContent = t; note.hidden = !t; }
    function send(path, body, button, done) {
      button.disabled = true;
      call(path, Object.assign({ id: id }, body)).then(function (b) {
        button.disabled = false;
        if (!b.ok) return say(b.errors ? Object.values(b.errors).join(' ') : 'That did not save. Try again.');
        say(''); done(); refresh();
      }).catch(function () { button.disabled = false; say('No connection. Try again.'); });
    }
    function refresh() {
      clearTimeout(timer);
      call('/item?id=' + id).then(function (b) {
        if (location.hash.slice(1).split('.')[0] !== id) return;
        if (b.status_code === 401) return signIn('That link has expired. Sign in with the desk key.');
        if (b.status_code === 404) return root.replaceChildren(el('p', { text: 'That request was not found.' }));
        if (!b.ok) throw b;
        if (!built) { build(b); built = true; }
        draw(b);
        timer = setTimeout(refresh, 4000);
      }).catch(function () { if (built) say('No connection. Trying again.'); timer = setTimeout(refresh, 6000); });
    }
    function build(b) {
      var r = b.request, text = el('textarea', { id: 'd-msg', rows: 3, maxlength: 4000 }), sendB = el('button', { type: 'submit', 'class': 'btn btn-primary', text: 'Send' });
      var chat = el('form', { 'class': 'iq-chat' }, el('label', { 'for': 'd-msg', text: 'Reply on their page' }), text, sendB);
      chat.addEventListener('submit', function (e) { e.preventDefault(); if (text.value.trim()) send('/reply', { body: text.value }, sendB, function () { text.value = ''; }); });

      var f = function (name, label, type, extra) { return el('div', { 'class': 'ag-field' }, el('label', { 'for': 'q-' + name, text: label }), el(type === 'area' ? 'textarea' : 'input', Object.assign({ id: 'q-' + name, name: name }, type === 'area' ? { rows: 2, maxlength: 1000 } : { type: type || 'text' }, extra || {}))); };
      var saveB = el('button', { type: 'submit', 'class': 'btn btn-primary btn-block', text: 'Show this price to ' + r.name.split(' ')[0] });
      var quote = el('form', { 'class': 'ag-form', novalidate: true, 'data-ag-secure': 'desk' }, el('h2', { text: 'Post a price' }), el('p', { 'class': 'ag-hint', text: 'Open: ' + r.systems.join(', ') }),
        f('carrier', 'Insurer'), f('premium', 'Full premium with fees and taxes', 'text', { inputmode: 'decimal', placeholder: '$' }),
        el('div', { 'class': 'ag-field' }, el('label', { 'for': 'q-per', text: 'For' }), el('select', { id: 'q-per', name: 'per' }, el('option', { text: 'year' }), el('option', { text: '6 months' }))),
        f('terms', 'Limits, deductibles and exclusions', 'area'), f('validUntil', 'Good until', 'date'),
        el('div', { 'class': 'ag-check' }, el('input', { type: 'checkbox', id: 'q-surplus', name: 'surplus' }), el('label', { 'for': 'q-surplus', text: 'Surplus lines insurer' })), saveB);
      quote.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = quote.elements;
        send('/quote', { carrier: q.carrier.value, premium: q.premium.value, per: q.per.value, terms: q.terms.value, validUntil: q.validUntil.value, surplus: q.surplus.checked }, saveB, function () { quote.reset(); });
      });
      var body = 'Hi ' + r.name.split(' ')[0] + ',\n\nThere is an update on your ' + r.label.toLowerCase() + ' quote (' + r.ref + '):\n' + r.clientUrl + '\n\nBill Seery\nAlphaGen Insurance Agency\nFL License G164863\n(561) 220-0402';
      root.replaceChildren(listKey ? el('a', { href: '#', text: 'All requests' }) : '', el('h1', { text: r.name }), head,
        el('div', { 'class': 'btn-row' }, r.phone ? el('a', { href: 'tel:' + r.phone.replace(/[^\d+]/g, ''), 'class': 'btn btn-primary', text: 'Call' }) : null,
          el('a', { href: 'mailto:' + encodeURIComponent(r.email) + '?subject=' + encodeURIComponent('Your quote ' + r.ref) + '&body=' + encodeURIComponent(body), 'class': 'btn btn-outline', text: 'Email' }),
          b.textUrl && r.phone && r.text_ok ? el('a', { href: b.textUrl, target: '_blank', rel: 'noopener', 'class': 'btn btn-outline', text: 'Text' }) : null),
        el('p', { 'class': 'iq-small', text: !r.phone ? 'No phone number given.' : r.phone + (r.text_ok ? '. Texting is OK.' : '. Has not agreed to texts.') }),
        el('div', { 'class': 'iq-live' }, el('div', { 'class': 'iq-main' }, el('section', { 'class': 'iq-panel' }, el('h2', { text: 'Chat' }), log, note, chat), quote), el('div', { 'class': 'iq-side' }, side)));
    }
    function draw(b) {
      var r = b.request, seen = r.client_seen && Date.now() - Date.parse(r.client_seen) < 45000;
      b.messages.forEach(function (m) {
        if (m.id <= after) return;
        after = m.id;
        log.appendChild(el('li', { 'class': 'iq-msg iq-' + (m.sender === 'agent' ? 'client' : m.sender === 'client' ? 'agent' : 'system') }, el('span', { 'class': 'iq-who', text: (m.sender === 'agent' ? 'You' : m.sender === 'client' ? r.name.split(' ')[0] : 'Page') + ', ' + when(m.created_at) }), el('p', { text: m.body })));
        log.scrollTop = log.scrollHeight;
      });
      head.replaceChildren(stuckBox(b.stuck) || '', el('p', {}, r.label + ' \u00b7 ' + r.ref + ' \u00b7 ', el('strong', { text: seen ? 'On the page now' : 'Left ' + when(r.client_seen || r.created_at) })));
      var now = JSON.stringify([r.status, b.quotes, b.starts]);
      if (now === last) return;
      last = now;
      var pick = el('select', { id: 'd-status' }, ['new', 'quoted', 'start_requested', 'bound', 'certificate_sent', 'closed'].map(function (s) { return el('option', { value: s, text: words(s), selected: s === r.status }); }));
      var setB = el('button', { type: 'button', 'class': 'btn btn-outline', text: 'Update', onclick: function () { send('/status', { status: pick.value }, setB, function () {}); } });
      var facts = function (o, names) { return el('dl', { 'class': 'iq-facts' }, Object.keys(o).map(function (k) { return el('div', {}, el('dt', { text: (names && names[k]) || words(k) }), el('dd', { text: o[k] === true ? 'Yes' : typeof o[k] === 'number' && /^(rebuild|building|revenue|payroll|contents)$/.test(k) ? money(o[k]) : String(o[k]) })); })); };
      side.replaceChildren(
        el('section', { 'class': 'iq-panel' }, el('h2', { text: 'Status' }), el('div', { 'class': 'ag-form iq-plain' }, el('label', { 'for': 'd-status', text: 'Tell them where it stands' }), pick, setB), el('p', { 'class': 'iq-small', text: 'Choose Bound only after the insurer confirms it. Their page then says the policy is in force.' })),
        b.starts.length ? el('section', { 'class': 'iq-panel iq-self' }, el('h2', { text: 'Wants to start' }), b.starts.map(function (s) { return facts(s.details, b.labels); })) : '',
        b.quotes.length ? el('section', { 'class': 'iq-panel' }, el('h2', { text: 'Prices posted' }), b.quotes.map(function (q) { return el('p', { text: q.carrier + ', ' + money(q.premium) + ' per ' + q.per }); })) : '',
        el('section', { 'class': 'iq-panel' }, el('h2', { text: 'Their answers' }), el('p', { text: 'Saw: ' + shown(r.price) + (r.price.why ? ' (' + r.price.why + ')' : '') }), facts(r.answers, FACTS)));
    }
    refresh();
  }

  function open() {
    clearTimeout(timer);
    var h = location.hash.slice(1), id = h.split('.')[0];
    if (!/^[0-9a-f]{32}$/.test(id)) return list();
    key = h.indexOf('.') > 0 ? h : listKey;
    if (!key) return signIn();
    root.replaceChildren(el('p', { text: 'Opening\u2026' }));
    item(id);
  }
  window.addEventListener('hashchange', open);
  open();
})();
