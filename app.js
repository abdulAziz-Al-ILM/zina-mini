/* No upload endpoints, trackers or file persistence. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), tg = window.Telegram?.WebApp;
  const config = window.ZINA_CONFIG || {};
  const username = /^[a-zA-Z0-9_]{5,32}$/.test(config.botUsername || '') ? config.botUsername : '';
  const botUrl = username ? `https://t.me/${username}` : '';
  let parsed = null, original = [], round = [], answers = [], at = 0, busy = false;
  const demo = '1. Bir bayt necha bitdan iborat?\n+A) 8 bit\nB) 4 bit\nC) 16 bit\nD) 32 bit\n\n2. O‘zbekiston poytaxti qaysi shahar?\nA) Samarqand\n+B) Toshkent\nC) Buxoro\n\n3. Suvning kimyoviy formulasi qanday?\nA) CO2\nB) O2\n+C) H2O';
  try { tg?.ready(); tg?.expand(); tg?.setHeaderColor('#F8FAF8'); tg?.setBackgroundColor('#F8FAF8'); } catch (_) { /* Normal browser remains functional. */ }
  function notice(text) { $('notice').textContent = text; $('notice').hidden = !text; }
  function show(id) { for (const name of ['home', 'player', 'result']) $(name).hidden = name !== id; if ($('feedback-card')) $('feedback-card').hidden = id === 'player'; notice(''); window.scrollTo({ top: 0, behavior: 'instant' }); }
  function el(tag, text, className) { const e = document.createElement(tag); e.textContent = text; if (className) e.className = className; return e; }
  function readFile(file, method) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi. Uni qurilmaga saqlab qayta tanlang.'));
      if (method === 'text') reader.readAsText(file, 'UTF-8'); else reader.readAsArrayBuffer(file);
    });
  }
  let mammothPromise;
  function loadMammoth() {
    if (!mammothPromise) mammothPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mammoth@1.9.1/mammoth.browser.min.js';
      script.crossOrigin = 'anonymous'; script.referrerPolicy = 'no-referrer';
      const timer = setTimeout(() => { script.remove(); mammothPromise = null; reject(new Error('DOCX kutubxonasi yuklanmadi. Internetni tekshiring yoki TXT ishlating.')); }, 15000);
      script.onload = () => { clearTimeout(timer); resolve(window.mammoth); };
      script.onerror = () => { clearTimeout(timer); script.remove(); mammothPromise = null; reject(new Error('DOCX kutubxonasi yuklanmadi. Qayta urinib ko‘ring yoki TXT ishlating.')); };
      document.head.append(script);
    });
    return mammothPromise;
  }
  $('file').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file || busy) return;
    busy = true; $('file').disabled = true; $('parse-text').disabled = true; $('demo').disabled = true;
    $('review').hidden = true; notice(''); $('file-status').textContent = 'Fayl qurilmangizda o‘qilmoqda…';
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      if (!['txt', 'docx'].includes(ext)) throw new Error('Faqat TXT yoki DOCX tanlang. PDF Android ilovada ishlaydi.');
      if (!file.size || file.size > 8 * 1024 * 1024) throw new Error('Bo‘sh bo‘lmagan, 8 MB gacha faylni tanlang.');
      let text;
      if (ext === 'txt') {
        text = await readFile(file, 'text');
        if (text.includes('\u0000')) throw new Error('TXT UTF-8 formatida bo‘lishi kerak. Word orqali UTF-8 sifatida saqlang.');
      } else {
        const buffer = await readFile(file, 'buffer'); ZinaParser.checkDocx(buffer);
        const mammoth = await loadMammoth();
        const value = await mammoth.extractRawText({ arrayBuffer: buffer }); text = value.value;
      }
      if (text.length > 2000000) throw new Error('Matn hajmi katta. Hujjatni bo‘lib yuklang (2 million belgi chegarasi).');
      $('source').value = text; $('file-status').textContent = `${file.name} · faqat qurilmangizda o‘qildi`;
      analyze();
    } catch (error) { notice(error.message || 'Faylni tahlil qilib bo‘lmadi.'); $('file-status').textContent = ''; }
    finally { busy = false; $('file').disabled = false; $('parse-text').disabled = false; $('demo').disabled = false; $('file').value = ''; }
  });
  function analyze() {
    try {
      parsed = ZinaParser.parse($('source').value, $('symbol').value);
      const invalid = parsed.questions.length - parsed.valid.length;
      $('review').hidden = false; $('review-title').textContent = `${parsed.questions.length} ta savol topildi`;
      $('review-summary').textContent = `${parsed.valid.length} ta savol tayyor${invalid ? ` · ${invalid} tasini tuzatish kerak` : '. Javoblarni tekshirib, mashqni boshlang.'}`;
      $('warnings').replaceChildren(...parsed.warnings.slice(0, 30).map(w => el('li', w)));
      $('question-preview').replaceChildren(...parsed.questions.slice(0, 30).map(q => {
        const card = el('div', '', 'preview'); card.append(el('strong', `${q.id}. ${q.text}`));
        card.append(el('p', q.errors.length ? `${q.line}-qator · ${q.errors.join('; ')}` : `${q.choices.length} variant · to‘g‘ri javob: ${q.choices.find(c => c.correct).text}`)); return card;
      }));
      if (parsed.questions.length > 30) $('question-preview').append(el('p', `Ko‘rinishda dastlabki 30 ta. Mashqqa jami ${parsed.valid.length} ta savol kiradi.`, 'hint'));
      $('skip-invalid').checked = false; $('skip-label').hidden = !invalid; updateStart(); notice('');
      $('review').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) { notice(error.message); $('review').hidden = true; }
  }
  function updateStart() { $('start').disabled = !parsed?.valid.length || (parsed.valid.length !== parsed.questions.length && !$('skip-invalid').checked); }
  $('parse-text').onclick = analyze; $('skip-invalid').onchange = updateStart;
  $('demo').onclick = () => { $('source').value = demo; $('file-status').textContent = 'Namuna test · 3 savol'; analyze(); };
  $('start').onclick = () => { original = parsed.valid; begin(original); };
  function begin(questions) {
    round = ZinaParser.shuffle(questions).map(q => ({ ...q, choices: ZinaParser.shuffle(q.choices) }));
    answers = []; at = 0; show('player'); paintQuestion();
  }
  function paintQuestion() {
    const q = round[at]; $('position').textContent = `${at + 1} / ${round.length} SAVOL`;
    $('score').textContent = `${answers.filter(Boolean).length} ta to‘g‘ri`;
    $('progress').style.width = `${at / round.length * 100}%`;
    $('question').textContent = q.text; $('feedback').textContent = ''; $('feedback').className = '';
    $('next').disabled = true; $('next').textContent = at === round.length - 1 ? 'Natijani ko‘rish →' : 'Keyingi savol →';
    $('choices').replaceChildren(...q.choices.map((c, index) => {
      const button = el('button', '', 'choice'); button.append(el('span', String.fromCharCode(65 + index)), document.createTextNode(c.text));
      button.onclick = () => {
        if (answers.length > at) return;
        answers.push(c.correct);
        for (const [i, b] of [...$('choices').children].entries()) { b.disabled = true; if (q.choices[i].correct) b.classList.add('correct'); }
        if (!c.correct) button.classList.add('wrong');
        $('feedback').textContent = c.correct ? 'To‘g‘ri! Yana bir qadam oldinga.' : 'Bu safar xato. To‘g‘ri javob yashil bilan belgilandi.';
        $('feedback').className = c.correct ? 'good' : 'bad'; $('score').textContent = `${answers.filter(Boolean).length} ta to‘g‘ri`; $('next').disabled = false;
        try { tg?.HapticFeedback?.notificationOccurred(c.correct ? 'success' : 'error'); } catch (_) {}
      };
      return button;
    }));
  }
  $('next').onclick = () => { if (answers.length <= at) return; at++; if (at >= round.length) finish(); else { paintQuestion(); window.scrollTo(0, 0); } };
  function finish() {
    show('result'); const correct = answers.filter(Boolean).length;
    $('result-score').textContent = `${Math.round(correct / round.length * 100)}%`;
    $('result-text').textContent = `${round.length} savoldan ${correct} tasi to‘g‘ri. ${round.length - answers.length} ta javobsiz.`;
    $('mistakes').disabled = correct === round.length;
  }
  $('quit').onclick = () => { if (window.confirm('Mashq tugatilsinmi? Javobsiz savollar ham natijada ko‘rsatiladi.')) finish(); };
  $('retry').onclick = () => begin(original);
  $('mistakes').onclick = () => { const wrong = round.filter((_, i) => answers[i] !== true); if (wrong.length) begin(wrong); };
  function goHome() { if (!$('player').hidden && !window.confirm('Mashqdan chiqilsinmi? Bu urinish yo‘qoladi.')) return; show('home'); }
  $('new-file').onclick = goHome; $('brand').onclick = e => { e.preventDefault(); goHome(); };
  for (const opener of document.querySelectorAll('.feedback-open')) {
    opener.onclick = () => {
      $('feedback-details').open = true;
      $('feedback-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('feedback-text').focus({ preventScroll: true });
    };
  }
  if ($('feedback-form')) $('feedback-form').onsubmit = event => {
    event.preventDefault();
    const text = $('feedback-text').value.trim(), kind = $('feedback-kind').value;
    const status = $('feedback-status');
    if (!text) { status.textContent = 'Taklif yoki muammoni yozing.'; return; }
    const payload = JSON.stringify({ v: 1, type: 'feedback', kind, text });
    if (new TextEncoder().encode(payload).length > 3900) { status.textContent = 'Xabar uzun. Biroz qisqartiring yoki bot chatiga yozing.'; return; }
    const keyboard = new URLSearchParams(location.search).get('launch') === 'keyboard';
    if (keyboard && tg?.platform && tg.platform !== 'unknown' && !tg.initDataUnsafe?.query_id) {
      try {
        tg.sendData(payload);
        status.textContent = 'Xabar botga yuborildi. Tasdiqni bot chatida ko‘ring.';
        $('feedback-form').querySelector('button').disabled = true;
        return;
      } catch (_) { /* Offer the private chat route below. */ }
    }
    if (!botUrl) { status.textContent = 'Bot hali ulanmagan. Keyinroq qayta urinib ko‘ring.'; return; }
    status.replaceChildren(document.createTextNode('Matnni nusxalang, so‘ng botni ochib chatga yuboring. '));
    const copy = el('button', 'Matnni nusxalash', 'text-button'); copy.type = 'button';
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(text); copy.textContent = 'Nusxalandi ✓'; }
      catch (_) { $('feedback-text').select(); copy.textContent = 'Matn belgilandi — nusxalang'; }
    };
    const link = el('a', 'Botga yozish →'); link.href = `${botUrl}?start=feedback`; link.target = '_blank'; link.rel = 'noopener noreferrer';
    status.append(copy, document.createTextNode(' · '), link);
  };
  $('share').onclick = async () => {
    const text = 'Sessiyaga Zina bilan tayyorlaning: TXT yoki DOCX faylingizdan bepul test yeching. Fayllar telefonda qoladi.';
    try {
      if (username && tg?.platform !== 'unknown' && tg?.isVersionAtLeast?.('6.7')) { tg.switchInlineQuery('zina', ['groups']); return; }
    } catch (_) { /* Telegram launch modes vary; use a standard share link. */ }
    const url = botUrl || location.href.split('?')[0].split('#')[0];
    if (tg?.platform && tg.platform !== 'unknown') { tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`); return; }
    if (navigator.share) { try { await navigator.share({ title: 'Zina', text, url }); } catch (_) {} }
    else window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };
  for (const slot of document.querySelectorAll('.lead-slot')) {
    slot.append($('lead-template').content.cloneNode(true));
    const form = slot.querySelector('form'), status = slot.querySelector('.lead-status');
    if (!username) {
      for (const control of form.elements) control.disabled = true;
      status.textContent = 'Bot ulanmoqda. Hozircha yuqoridagi testdan erkin foydalaning; yopiq sinovga yozilish tez orada ochiladi.';
    }
    form.onsubmit = event => {
      event.preventDefault();
      const gmail = form.elements.gmail.value.trim().toLowerCase();
      if (!/^[a-z0-9](?:[a-z0-9.+]*[a-z0-9])?@gmail\.com$/.test(gmail) || gmail.length > 254) { status.textContent = 'To‘g‘ri @gmail.com manzilini kiriting.'; return; }
      if (!form.elements.consent.checked) return;
      const keyboard = new URLSearchParams(location.search).get('launch') === 'keyboard';
      if (keyboard && tg?.platform && tg.platform !== 'unknown' && !tg.initDataUnsafe?.query_id) {
        try {
          tg.sendData(JSON.stringify({ v: 1, type: 'tester_signup', gmail, consent: true, updates: form.elements.updates.checked }));
          status.textContent = 'Ariza botga yuborildi. Javobni bot chatida ko‘ring.';
          form.querySelector('button').disabled = true;
        } catch (_) { status.textContent = 'Bot chatiga qaytib, “Test boshlash” tugmasidan qayta oching yoki Gmail’ni botga yozing.'; }
      } else {
        status.replaceChildren(document.createTextNode('Botni ochib “Android ilova”ni bosing va Gmail manzilingizni chatga yuboring. '));
        const link = el('a', 'Botga o‘tish →'); link.href = `${botUrl}?start=android`; link.target = '_blank'; link.rel = 'noopener noreferrer'; status.append(link);
      }
    };
  }
})();
