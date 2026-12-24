/* Instant quote pages (/instant-quote/ and one page per coverage), 2026-12-24.
   Asks the questions, shows a price or says Bill is pricing it, then keeps the page
   live: posted quotes, chat, call-me, and the request to start coverage.
   Talks to /api/instant/* (Worker alphagen-instant-api). If that does not answer,
   the same details go to /api/quote, so a request is never lost. */
(function () {
  'use strict';
  var root = document.getElementById('iq');
  if (!root) return;

  var API = '/api/instant', PHONE = '(561) 220-0402', TEL = 'tel:5612200402';
  var SITEKEY = '0x4AAAAAAFJE_EDJ9yD3WxUQ';
  var COUNTY = ['Palm Beach', 'Broward', 'Miami-Dade', 'Other Florida county'];
  var CLAIMS = ['None', '1', '2 or more'], YES = ['Yes', 'No'], MAYBE = ['Yes', 'No', 'Not sure'];

  /* [name, label, kind, extra, hint]. kind: text | area | money | num | date | an array of choices.
     A name ending in ? is optional. The Worker holds the matching list (pricing.js FIELDS). */
  var ADDRESS = ['address', 'Property address', 'text', 'street-address', 'Street, city and ZIP'];
  var BIZ = [['work', 'What does the business do?', 'area', '', 'Describe the actual work, such as "install network cabling in offices".'],
    ['address', 'Business address', 'text', 'street-address', 'Street, city and ZIP']];
  var START = ['start?', 'When do you need it to start?', 'date'];
  var LINES = {
    'homeowners': { title: 'Homeowners', blurb: 'Houses and townhouses you live in', personal: true, tag: 'Homeowners', old: 'homeowners', fields: [ADDRESS,
      ['county', 'County', COUNTY], ['type', 'Type of home', ['House', 'Townhouse', 'Condo unit', 'Mobile or manufactured home']],
      ['use', 'How is it used?', ['Primary home', 'Second home', 'Rented to tenants']],
      ['rebuild', 'Cost to rebuild', 'money', '', 'Not the market value. If you have a policy, use the dwelling amount (Coverage A).'],
      ['year', 'Year built', 'num'], ['roof', 'Year the roof was last replaced', 'num', '', 'If it is the original roof, use the year built.'],
      ['construction', 'Built of', ['Concrete block', 'Wood frame', 'Not sure']], ['east', 'Which side of I-95?', ['East of I-95', 'West of I-95', 'Not sure']],
      ['pool?', 'Swimming pool', YES], ['claims', 'Claims in the last five years', CLAIMS], START] },
    'flood': { title: 'Flood', blurb: 'Homes in any flood zone', personal: true, tag: 'Flood', old: 'personal-lines', fields: [ADDRESS, ['county', 'County', COUNTY],
      ['rebuild', 'Cost to rebuild', 'money', '', 'Not the market value. If you have a policy, use the dwelling amount.'],
      ['zone', 'Flood zone', ['X', 'AE or AH', 'V or VE', 'Not sure'], '', 'It is on your survey or current flood policy. Not sure is fine.'],
      ['water', 'Is the property on the water?', YES, '', 'Ocean, Intracoastal, canal or lake.'], ['floods', 'Has it ever flooded?', MAYBE], START] },
    'landlord': { title: 'Commercial landlord', blurb: 'Retail, office and warehouse buildings you lease out', tag: 'Commercial-Property', old: 'commercial', fields: [ADDRESS, ['county', 'County', COUNTY],
      ['use', 'Main type of tenant', ['Retail', 'Office', 'Warehouse or flex', 'Medical', 'Restaurant or bar', 'Apartments', 'Other']],
      ['sqft', 'Building size in square feet', 'num'], ['year', 'Year built', 'num'],
      ['leases', 'Do your leases require tenants to insure themselves and name you?', MAYBE], ['claims', 'Claims in the last five years', CLAIMS],
      ['building?', 'Building value to insure', 'money', '', 'Leave blank for liability only.'], START] },
    'general-liability': { title: 'General liability', blurb: 'Contractors, shops and service businesses', tag: 'General-Liability', old: 'general-liability', fields: BIZ.concat([
      ['revenue', 'Sales in the last twelve months', 'money'], ['payroll', 'Payroll in the last twelve months', 'money', '', 'Use zero if there are no employees.'], ['employees', 'Number of employees', 'num'],
      ['subs', 'Do you use subcontractors?', YES], ['claims', 'Claims in the last five years', CLAIMS],
      ['limits?', 'Limits your contract or lease asks for', ['$1 million / $2 million', '$2 million / $4 million', 'Not sure']], START]) },
    'business-owners': { title: "Business owner's policy", blurb: 'Liability and property together', tag: 'BOP', old: 'commercial', fields: BIZ.concat([
      ['revenue', 'Sales in the last twelve months', 'money'], ['payroll', 'Payroll in the last twelve months', 'money', '', 'Use zero if there are no employees.'], ['employees', 'Number of employees', 'num'],
      ['contents', 'Value of equipment, furniture and stock', 'money'], ['tenure', 'Your space', ['Rent', 'Own', 'Work from home']], ['claims', 'Claims in the last five years', CLAIMS], START]) },
    'workers-comp': { title: "Workers' compensation", blurb: 'Businesses with employees', tag: 'Workers-Comp', old: 'workers-comp', fields: BIZ.concat([
      ['payroll', 'Payroll in the last twelve months', 'money'], ['employees', 'Number of employees', 'num'], ['subs', 'Do you use subcontractors?', YES], ['claims', 'Claims in the last five years', CLAIMS], START]) },
    'cyber': { title: 'Cyber liability', blurb: 'Data breach, ransomware and payment fraud', tag: 'Cyber', old: 'cyber', fields: [BIZ[0],
      ['revenue', 'Sales in the last twelve months', 'money'], ['records', 'Customer records you hold', ['Under 1,000', '1,000 to 10,000', 'Over 10,000', 'Not sure']],
      ['mfa', 'Does email need a second step to sign in, such as a code?', MAYBE], ['incidents', 'Any cyber incident in the last three years?', YES],
      ['limits?', 'Limit you want', ['$250,000', '$500,000', '$1 million', 'Not sure']], START] },
    'umbrella': { title: 'Personal umbrella', blurb: 'Extra liability over your home and cars', personal: true, tag: 'Personal-Umbrella', old: 'personal-lines', fields: [['address', 'Home address', 'text', 'street-address', 'Street, city and ZIP'],
      ['limits', 'Limit you want', ['$1 million', '$2 million', '$3 million', '$5 million']], ['homes', 'Homes you own, including rentals', 'num'], ['vehicles', 'Cars, boats and motorcycles', 'num'],
      ['drivers', 'Drivers in the household', 'num'], ['young', 'Any driver under twenty-five?', YES], ['claims', 'Accidents or claims in the last five years', CLAIMS], START] }
  };

  /* ---------------------------------------------------------------- helpers */

  // Text always goes in as text, never as markup, so nothing typed can become code.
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
  function track(name, params) { if (typeof window.agTrack === 'function') window.agTrack(name, params); }
  function phoneLink(label) { return el('a', { href: TEL, 'data-label': 'instant_quote', text: label || PHONE }); }
  function call(path, body, id) {
    var opts = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers: { 'X-Request-Id': id } };
    return fetch(API + path, opts).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (b) { return { status: res.status, body: b || {} }; });
    });
  }

  function field(f, prefix) {
    var opt = /\?$/.test(f[0]), name = f[0].replace('?', ''), kind = f[2], id = prefix + '-' + name, hint = f[4] ? id + '-hint' : null, input;
    var common = { id: id, name: name, required: !opt, 'aria-describedby': hint };
    if (Array.isArray(kind)) {
      input = el('select', common, el('option', { value: '', text: 'Choose' }), kind.map(function (o) { return el('option', { value: o, text: o }); }));
    } else if (kind === 'area') input = el('textarea', Object.assign(common, { rows: 3, maxlength: 300 }));
    else input = el('input', Object.assign(common, { type: kind === 'email' || kind === 'tel' || kind === 'date' ? kind : 'text', autocomplete: f[3] || 'off',
      inputmode: kind === 'money' || kind === 'num' ? 'numeric' : null, maxlength: kind === 'money' || kind === 'num' ? 14 : 200, placeholder: kind === 'money' ? '$' : null }));
    if (kind === 'money') input.addEventListener('blur', function () {
      var n = input.value.replace(/[$,\s]/g, '');
      if (/^\d+(\.\d+)?$/.test(n)) input.value = money(n);
    });
    return el('div', { 'class': 'ag-field' }, el('label', { 'for': id }, f[1], opt ? el('span', { 'class': 'ag-optional', text: ' (optional)' }) : el('span', { 'class': 'ag-req', 'aria-hidden': 'true', text: '*' })),
      input, hint ? el('p', { 'class': 'ag-hint', id: hint, text: f[4] }) : null);
  }
  function tick(name, label, prefix, required) {
    var id = prefix + '-' + name;
    return el('div', { 'class': 'ag-check' }, el('input', { type: 'checkbox', id: id, name: name, required: !!required }), el('label', { 'for': id, text: label }));
  }
  function showErrors(form, errors) {
    form.querySelectorAll('.ag-error, .ag-message').forEach(function (n) { n.remove(); });
    form.querySelectorAll('[aria-invalid]').forEach(function (n) {
      n.removeAttribute('aria-invalid');
      var hint = n.id + '-hint';
      if (document.getElementById(hint)) n.setAttribute('aria-describedby', hint); else n.removeAttribute('aria-describedby');
    });
    var firstBad = null, general = [];
    Object.keys(errors).forEach(function (k) {
      var input = form.elements[k];
      if (!input || !input.parentNode) { general.push(errors[k]); return; }
      var id = input.id + '-error';
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', ((input.getAttribute('aria-describedby') || '') + ' ' + id).trim());
      input.parentNode.appendChild(el('p', { 'class': 'ag-error', id: id, text: errors[k] }));
      if (!firstBad || input.compareDocumentPosition(firstBad) & 4) firstBad = input;
    });
    if (general.length) {
      var box = el('p', { 'class': 'ag-message', role: 'alert', text: general.join(' ') });
      var button = form.querySelector('button[type="submit"]');
      button.parentNode.insertBefore(box, button);
      if (!firstBad) box.scrollIntoView({ block: 'center' });
    }
    if (firstBad) firstBad.focus();
  }
  // A complaint goes away as soon as the person answers it.
  root.addEventListener('input', function (e) {
    if (e.target.getAttribute('aria-invalid') !== 'true') return;
    var note = document.getElementById(e.target.id + '-error');
    if (note) note.remove();
    e.target.removeAttribute('aria-invalid');
  });
  function missing(form) {
    var out = {};
    form.querySelectorAll('[required]').forEach(function (n) { if (n.type === 'checkbox' ? !n.checked : !n.value.trim()) out[n.name] = n.type === 'checkbox' ? 'Please confirm this.' : 'Required.'; });
    return out;
  }
  function busy(button, on, label) {
    button.disabled = on;
    button.setAttribute('aria-busy', on ? 'true' : 'false');
    if (on) { button.dataset.label = button.textContent; button.textContent = label; } else if (button.dataset.label) button.textContent = button.dataset.label;
  }

  /* ---------------------------------------------------------- bot check */

  var widget = null, tokenWait = null;
  function loadCheck(box) {
    var ready = function () {
      if (!window.turnstile || !document.body.contains(box)) return;
      widget = window.turnstile.render(box, { sitekey: SITEKEY, theme: 'light', appearance: 'interaction-only',
        callback: function (t) { if (tokenWait) { tokenWait(t); tokenWait = null; } }, 'error-callback': function () { return true; } });
    };
    if (window.turnstile) return ready();
    window.iqCheckReady = ready;
    if (!document.querySelector('script[data-iq-check]')) document.head.appendChild(el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=iqCheckReady', async: true, 'data-iq-check': true }));
  }
  function getToken(ms) {
    return new Promise(function (resolve) {
      var have = window.turnstile && widget !== null && window.turnstile.getResponse(widget);
      if (have) return resolve(have);
      var timer = setTimeout(function () { tokenWait = null; resolve(''); }, ms);
      tokenWait = function (t) { clearTimeout(timer); resolve(t); };
    });
  }
  function newCheck() { if (window.turnstile && widget !== null) { try { window.turnstile.reset(widget); } catch (e) { /* the next submit waits, then says so */ } } }

  /* ------------------------------------------------------ choose and ask */

  function chooser() {
    root.replaceChildren(el('h2', { text: 'What do you need to insure?' }), el('div', { 'class': 'iq-lines' }, Object.keys(LINES).map(function (k) {
      return el('a', { href: '/instant-quote/' + k + '/', 'class': 'iq-line' }, el('strong', { text: LINES[k].title }), el('span', { text: LINES[k].blurb }));
    })));
  }

  function askForm(line) {
    var L = LINES[line], check = el('div'), button = el('button', { type: 'submit', 'class': 'btn btn-primary btn-block', text: 'See my price' });
    // data-ag-secure keeps site.js from binding its own submit handler to this form.
    var form = el('form', { 'class': 'ag-form iq-form', novalidate: true, 'data-ag-secure': 'instant-quote' },
      el('fieldset', {}, el('legend', { text: L.personal ? 'About the property or household' : 'About the business or property' }), L.fields.map(function (f) { return field(f, 'iq'); })),
      el('fieldset', {}, el('legend', { text: 'Where should we send it?' }),
        field(['name', 'Full name', 'text', 'name'], 'iq'),
        L.personal ? null : field(['company', 'Business or owner name', 'text', 'organization'], 'iq'),
        field(['email', 'Email', 'email', 'email'], 'iq'),
        field(['phone?', 'Mobile phone', 'tel', 'tel'], 'iq'),
        tick('textOk', 'You may text me about this quote. Message and data rates may apply. Reply STOP to end.', 'iq'),
        el('div', { 'class': 'ag-hp', 'aria-hidden': 'true' }, el('label', { 'for': 'iq-website', text: 'Leave this field empty' }), el('input', { id: 'iq-website', name: 'website', type: 'text', tabindex: '-1', autocomplete: 'off' }))),
      check, button,
      el('p', { 'class': 'ag-privacy' }, 'We use your details only for this quote. Please leave out Social Security, license and card numbers. ', el('a', { href: '/privacy-policy/', text: 'Privacy policy' })));
    var began = false;
    form.addEventListener('focusin', function () {
      if (!began) { began = true; track('ag_form_start', { form_line: 'instant-' + line }); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (button.disabled) return;
      var bad = missing(form);
      if (Object.keys(bad).length) return showErrors(form, bad);
      showErrors(form, {});
      busy(button, true, 'Getting your price\u2026');
      submit(line, form, button);
    });
    root.replaceChildren(form);
    loadCheck(check);
  }

  function submit(line, form, button) {
    var L = LINES[line], v = function (n) { return form.elements[n] ? form.elements[n].value.trim() : ''; }, answers = {};
    L.fields.forEach(function (f) { var n = f[0].replace('?', ''); if (v(n)) answers[n] = v(n); });
    var attr = window.agAttribution ? window.agAttribution() : null;
    var body = { line: line, answers: answers, name: v('name'), email: v('email'), phone: v('phone'), company: v('company'),
      textOk: form.elements.textOk.checked, website: v('website'), page: location.pathname, attribution: attr ? attr.line : '' };
    getToken(10000).then(function (token) {
      if (!token) throw { check: true };
      body.token = token;
      return call('/start', body);
    }).then(function (r) {
      if (r.body.ok) {
        lead(line, body, attr, r.body.ref);
        history.replaceState(null, '', '#r=' + r.body.id);
        return live(r.body.id);
      }
      if (r.status === 422) {
        track('ag_form_error', { form_line: 'instant-' + line, error_reason: 'invalid:' + Object.keys(r.body.errors || {}).join(',') });
        showErrors(form, r.body.errors || {}); newCheck(); busy(button, false);
        return;
      }
      throw { status: r.status };
    }).catch(function (err) {
      track('ag_form_error', { form_line: 'instant-' + line, error_reason: err && err.check ? 'turnstile_missing' : err && err.status ? 'http_' + err.status : 'network' });
      if (err && err.check) {
        showErrors(form, { form: 'The security check did not load. Turn off any ad blocker for this page and try again, or call ' + PHONE + '.' });
        busy(button, false);
        return;
      }
      backup(line, body, attr, form, button);
    });
  }

  /* The pricing service did not answer. Send the same details to the regular form. */
  function backup(line, body, attr, form, button) {
    newCheck();
    getToken(10000).then(function (token) {
      var d = new FormData(), old = LINES[line].old;
      if (/^(commercial|workers-comp|general-liability|cyber)$/.test(old) && !(body.phone && body.company)) old = 'general-inquiry';
      d.set('line', old);
      ['name', 'email', 'phone', 'company'].forEach(function (k) { d.set(k, body[k]); });
      d.set('notes', ('INSTANT QUOTE, online pricing was down\nCoverage: ' + LINES[line].title + '\n' + Object.keys(body.answers).map(function (k) { return k + ': ' + body.answers[k]; }).join('\n') +
        '\nTexting: ' + (body.textOk ? 'OK' : 'not agreed') + '\n\n' + body.attribution).slice(0, 3900));
      d.set('page', location.pathname); d.set('cf-turnstile-response', token);
      return fetch('/api/quote', { method: 'POST', body: d, headers: { Accept: 'application/json' } });
    }).then(function (res) { return res.json(); }).then(function (b) {
      if (!b || !b.ok) throw new Error('refused');
      lead(line, body, attr, 'online pricing was down');
      root.replaceChildren(el('div', { 'class': 'iq-panel' }, el('h2', { text: 'We have your request' }),
        el('p', { text: 'Online pricing is not working at the moment, so Bill will price this himself and email ' + body.email + '.' }), el('p', {}, 'If it is urgent, call ', phoneLink(), '.')));
      root.scrollIntoView();
    }).catch(function () {
      showErrors(form, { form: 'We could not send your request. Nothing you typed is lost. Try again in a minute, or call ' + PHONE + '.' });
      newCheck(); busy(button, false);
    });
  }

  /* Analytics and the contact record. Runs once, only after a request is stored. */
  function lead(line, body, attr, ref) {
    var L = LINES[line], params = { currency: 'USD', value: 1.0, form_line: 'instant-' + line }, k;
    for (k in (attr && attr.params) || {}) params[k] = attr.params[k];
    track('generate_lead', params);
    if (typeof window.agAgile !== 'function') return;
    var tags = ['INS-Contact', 'INS-Role-Client', 'INS-Src-Website', 'INS-Src-Instant-Quote', 'ins-dial-list', 'ins-web-lead', 'INS-Aud-Client-' + (L.personal ? 'Personal' : 'Commercial'), 'INS-Line-' + L.tag];
    var d = new FormData();
    d.set('line', 'instant-' + line);
    ['name', 'email', 'phone', 'company'].forEach(function (n) { d.set(n, body[n]); });
    d.set('notes', 'Instant quote ' + ref + ': ' + L.title + '\n' + Object.keys(body.answers).map(function (n) { return n + ': ' + body.answers[n]; }).join('\n') + '\nTexting: ' + (body.textOk ? 'OK' : 'not agreed') + '\n' + body.attribution);
    window.agAgile(el('form', { 'data-agile-tags': tags.join(',') }), d);
  }

  /* ------------------------------------------------------------ live page */

  function live(id) {
    var after = 0, last = null, misses = 0, timer = null, polling = false, priceBox = el('div', { 'aria-live': 'polite' }), startBox = el('div'), log = el('ol', { 'class': 'iq-log', 'aria-live': 'polite', 'aria-label': 'Messages' }),
      warn = el('p', { 'class': 'iq-warn', role: 'status', hidden: true }), refLine = el('p', { 'class': 'iq-ref' });

    var chatInput = el('textarea', { id: 'iq-chat', name: 'body', rows: 2, maxlength: 2000 }), chatButton = el('button', { type: 'submit', 'class': 'btn btn-primary', text: 'Send' });
    var chat = el('form', { 'class': 'iq-chat', novalidate: true }, el('label', { 'for': 'iq-chat', text: 'Message Bill' }), chatInput, chatButton);
    chat.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = chatInput.value.trim();
      if (!text || chatButton.disabled) return;
      busy(chatButton, true, 'Sending\u2026');
      call('/message', { id: id, body: text }).then(function (r) {
        busy(chatButton, false);
        if (!r.body.ok) throw r;
        chatInput.value = ''; note(''); poll(true);
      }).catch(function (r) {
        busy(chatButton, false);
        note(r && r.status === 429 ? 'That is a lot of messages for one hour. Please call ' + PHONE + '.' : 'Your message did not send. Try again, or call ' + PHONE + '.');
      });
    });

    var callButton = el('button', { type: 'submit', 'class': 'btn btn-outline', text: 'Ask Bill to call me' });
    var callForm = el('form', { 'class': 'ag-form iq-call', novalidate: true, 'data-ag-secure': 'instant-quote' }, field(['phone', 'Phone number', 'tel', 'tel'], 'iqc'), field(['when', 'When?', ['Now', 'Today', 'Tomorrow']], 'iqc'), callButton);
    callForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = missing(callForm);
      if (Object.keys(bad).length) return showErrors(callForm, bad);
      showErrors(callForm, {}); busy(callButton, true, 'Sending\u2026');
      call('/callme', { id: id, phone: callForm.elements.phone.value, when: callForm.elements.when.value }).then(function (r) {
        busy(callButton, false);
        if (r.body.errors) return showErrors(callForm, r.body.errors);
        if (!r.body.ok) throw r;
        poll(true);
      }).catch(function () { busy(callButton, false); showErrors(callForm, { form: 'That did not send. Please call ' + PHONE + '.' }); });
    });

    root.replaceChildren(el('div', { 'class': 'iq-live' },
      el('div', { 'class': 'iq-main' }, priceBox, startBox),
      el('div', { 'class': 'iq-side' }, el('section', { 'class': 'iq-panel' }, el('h2', { text: 'Questions?' }), log, warn, chat), el('details', { 'class': 'iq-panel' }, el('summary', { text: 'Prefer a call?' }), callForm), refLine)));
    root.scrollIntoView();

    function note(text) { warn.textContent = text; warn.hidden = !text; }

    function poll(now) {
      if (polling) return;
      clearTimeout(timer);
      if (document.hidden && !now) return;            // starts again when the tab is looked at
      polling = true;
      call('/status?after=' + after, null, id).then(function (r) {
        polling = false;
        if (r.status === 404) return gone();
        if (!r.body.ok) throw r;
        if (misses > 2) note('');
        misses = 0; draw(r.body); timer = setTimeout(poll, 4000);
      }).catch(function () {
        polling = false;
        if (++misses === 3) note('We lost the connection and are trying again. You can also call ' + PHONE + '.');
        timer = setTimeout(poll, Math.min(4000 * misses, 30000));
      });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(true); });

    function gone() {
      root.replaceChildren(el('div', { 'class': 'iq-panel' }, el('h2', { text: 'We could not find that quote' }), el('p', {}, 'The link may be incomplete. ', el('a', { href: '/instant-quote/', text: 'Start a new quote' }), ' or call ', phoneLink(), '.')));
    }

    function draw(s) {
      s.messages.forEach(function (m) {
        if (m.id <= after) return;
        after = m.id;
        log.appendChild(el('li', { 'class': 'iq-msg iq-' + m.sender }, el('span', { 'class': 'iq-who', text: { client: 'You', agent: 'Bill' }[m.sender] || 'AlphaGen' }), el('p', { text: m.body })));
        log.scrollTop = log.scrollHeight;
      });
      refLine.replaceChildren('Your reference is ' + s.ref + '. Save this page\u2019s link to come back to it. ', el('a', { href: 'mailto:?subject=' + encodeURIComponent('My AlphaGen quote ' + s.ref) + '&body=' + encodeURIComponent(location.href), text: 'Email me the link' }));
      var key = JSON.stringify([s.price, s.quotes, s.status, s.started]);
      if (key === last) return;
      last = key;
      priceBox.replaceChildren(el('section', { 'class': 'iq-panel' }, prices(s)));
      if (s.status === 'closed') startBox.replaceChildren();
      else if (s.quotes.length && !startBox.querySelector('form')) startBox.replaceChildren(startForm(s));
      else if (s.quotes.length) { var pick = startBox.querySelector('[name="quoteId"]'); if (pick) fillQuotes(pick, s.quotes); }
    }

    /* Generic insurer labels (Bill, 2026-12-24): the client page never names an insurer. */
    function insurerLabel(q, i) { return (q.surplus ? 'Surplus lines insurer ' : 'Insurer ') + String.fromCharCode(65 + i); }

    function prices(s) {
      var p = s.price, out = [el('p', { 'class': 'eyebrow', text: s.label })];
      if (s.quotes.length) {
        out.push(el('h2', { text: s.quotes.length > 1 ? 'Your quotes' : 'Your quote' }));
        s.quotes.forEach(function (q, i) {
          out.push(el('div', { 'class': 'iq-quote' }, el('div', {}, el('strong', { text: insurerLabel(q, i) }), q.surplus ? el('span', { 'class': 'iq-flag', text: 'Surplus lines' }) : null),
            el('p', { 'class': 'iq-price' }, money(q.premium), el('small', { text: q.per === 'year' ? ' a year' : ' for six months' })),
            q.terms ? el('p', { 'class': 'iq-terms', text: q.terms }) : null, q.valid_until ? el('p', { 'class': 'iq-terms', text: 'Good until ' + nice(q.valid_until) }) : null));
        });
        if (s.quotes.some(function (q) { return q.surplus; })) out.push(el('p', { 'class': 'iq-small', text: 'Surplus lines insurers are not covered by the Florida Insurance Guaranty Association if they become insolvent, and their rates and forms are not approved by a Florida regulator.' }));
        out.push(el('p', { 'class': 'iq-small', text: 'These prices depend on the insurer\u2019s final review and are not a contract of insurance. Coverage starts only when the insurer confirms it.' }));
      } else if (p.kind === 'estimate') {
        out.push(el('h2', { text: 'Your estimate' }), p.part ? el('p', { 'class': 'iq-part', text: p.part }) : null,
          el('p', { 'class': 'iq-price' }, money(p.low) + ' to ' + money(p.high), el('small', { text: ' a year' })), el('p', { text: p.basis }), el('p', { 'class': 'iq-small', text: 'Assumes: ' + p.assumes }),
          el('p', { 'class': 'iq-small', text: 'This is an estimate, not a quote or an offer of insurance. Bill is checking it with the insurers and will post a firm price here.' }));
      } else {
        out.push(el('h2', { text: 'Bill is pricing this for you' }),
          el('p', { text: 'We do not show an instant number for this one because ' + p.why + '. Bill has been told and will post the price on this page.' }),
          el('p', { text: 'You can close the page and come back with the same link.' }));
      }
      if (p.buyUrl && !s.started) {
        out.push(el('div', { 'class': 'iq-self' }, el('h3', { text: 'Need a certificate today?' }),
          el('p', { text: 'You can price and buy directly from the insurer online, and download the certificate as soon as you pay. AlphaGen earns a commission if you do.' }),
          el('a', { href: p.buyUrl, target: '_blank', rel: 'noopener', 'class': 'btn btn-outline', text: 'Continue to the insurer', onclick: function () { track('instant_quote_self_serve', { form_line: 'instant-' + s.line, carrier: p.carrier }); } })));
      }
      if (s.status === 'bound' || s.status === 'certificate_sent') out.push(el('p', { 'class': 'iq-good', text: s.status === 'bound' ? 'Your policy is in force.' : 'Your policy is in force and your certificate has been sent.' }));
      return out;
    }

    function nice(d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
    function fillQuotes(select, quotes) {
      var had = select.value;
      select.replaceChildren(el('option', { value: '', text: 'Choose' }), quotes.map(function (q, i) { return el('option', { value: q.id, text: insurerLabel(q, i) + ', ' + money(q.premium) }); }).concat(el('option', { value: 'help', text: 'Help me choose' })).reduce(function (f, o) { f.appendChild(o); return f; }, document.createDocumentFragment()));
      select.value = had || (quotes.length === 1 ? String(quotes[0].id) : '');
    }

    /* Start coverage, and ask for the certificate. Binding is always Bill's step. */
    function startForm(s) {
      var button = el('button', { type: 'submit', 'class': 'btn btn-primary btn-block', text: 'Ask to start coverage' });
      var pick = field(['quoteId', 'Which quote?', []], 'iqs'); fillQuotes(pick.querySelector('select'), s.quotes);
      var word = s.personal ? 'proof of insurance' : 'a certificate of insurance';
      var want = tick('wantsCertificate', 'I need ' + word, 'iqs'), more = el('div', { 'class': 'iq-more', hidden: true },
        field(['holder', s.personal ? 'Lender or person who needs it' : 'Certificate holder', 'text', '', s.personal ? 'As your lender wants it written.' : 'The landlord, client or general contractor asking for it.'], 'iqs'),
        field(['holderAddress?', 'Their address', 'text'], 'iqs'), field(['holderEmail?', 'Email it to', 'email'], 'iqs'),
        s.personal ? null : [tick('additionalInsured', 'They must be named as an additional insured', 'iqs'), tick('waiver', 'They need a waiver of subrogation', 'iqs'), tick('primary', 'They need primary and noncontributory wording', 'iqs')],
        field(['wording?', s.personal ? 'Anything else they asked for' : 'Insurance wording from the contract', 'area'], 'iqs'));
      var holder = more.querySelector('[name="holder"]');
      holder.required = false;
      want.querySelector('input').addEventListener('change', function (e) { more.hidden = !e.target.checked; holder.required = e.target.checked; });
      var form = el('form', { 'class': 'ag-form iq-start', novalidate: true, 'data-ag-secure': 'instant-quote' }, el('h2', { text: 'Ready to go ahead?' }),
        pick, field(['effective', 'Start date', 'date'], 'iqs'), want, more,
        tick('understood', 'I understand this is a request. I am not insured, and no certificate can be issued, until the insurer accepts the application and payment.', 'iqs', true), button);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (button.disabled) return;
        var bad = missing(form);
        if (Object.keys(bad).length) return showErrors(form, bad);
        showErrors(form, {}); busy(button, true, 'Sending\u2026');
        var b = { id: id };
        Array.prototype.forEach.call(form.elements, function (n) { if (n.name) b[n.name] = n.type === 'checkbox' ? n.checked : n.value.trim(); });
        call('/bind', b).then(function (r) {
          busy(button, false);
          if (r.body.errors) return showErrors(form, r.body.errors);
          if (!r.body.ok) throw r;
          track('instant_quote_start', { form_line: 'instant-' + s.line });
          var again = el('button', { type: 'button', 'class': 'btn btn-outline', text: s.personal ? 'Change this request' : 'Ask for another certificate', onclick: function () { startBox.replaceChildren(startForm(s)); } });
          startBox.replaceChildren(el('section', { 'class': 'iq-panel' }, el('form', { hidden: true }), el('h2', { text: 'Request sent' }),
            el('p', { text: 'Bill has your request. He will confirm the final price, send the application to sign, and send the insurer\u2019s payment link. You are not insured until the insurer confirms it.' }), again));
          startBox.scrollIntoView({ block: 'center' });
          poll(true);
        }).catch(function () { busy(button, false); showErrors(form, { form: 'That did not send. Try again, or call ' + PHONE + '.' }); });
      });
      return form;
    }
    return new Promise(function (done) { poll(true); done(); });
  }

  /* ---------------------------------------------------------------- start */

  function open() {
    var m = /^#r=([0-9a-f]{32})$/.exec(location.hash), line = root.getAttribute('data-line');
    if (m) live(m[1]);
    else if (LINES[line]) askForm(line);
    else chooser();
  }
  open();
})();
