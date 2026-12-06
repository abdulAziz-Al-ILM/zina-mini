/* Pure offline parser. Imported text is never interpreted as HTML or code. */
(function (root) {
  'use strict';
  const question = /^\s*(?:\d{1,5}\s*[.)]\s*|(?:savol|question|вопрос)\s*\d*\s*[:.)]\s*)/i;
  const label = /^\s*[A-Ha-hА-На-н]\s*[.)]\s*/;
  const bullet = /^\s*[-–•]\s+/;
  function parse(input, custom = '') {
    if (input.length > 2000000) throw new Error('Matn juda katta. 2 million belgigacha kiriting.');
    if (custom.length > 12) throw new Error('Maxsus belgi 12 belgidan oshmasin.');
    const markers = [...new Set(['+', '*', '#', '✓', custom.trim()].filter(Boolean))].sort((a, b) => b.length - a.length);
    const lines = input.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/^\ufeff/, '').split('\n');
    let stem = [], choices = [], line = 1, blank = false;
    const questions = [], warnings = [];
    function strip(raw) {
      let text = raw.trim(), correct = false;
      for (let pass = 0; pass < 3; pass++) {
        for (const mark of markers) {
          if (text.startsWith(mark)) { correct = true; text = text.slice(mark.length).trim(); }
          if (text.endsWith(mark)) { correct = true; text = text.slice(0, -mark.length).trim(); }
        }
        text = text.replace(label, '').replace(bullet, '').trim();
      }
      return { text, correct };
    }
    function flush() {
      if (!stem.length && !choices.length) return;
      if (questions.length >= 2000) throw new Error('Bir faylda 2000 tagacha savolni qo‘llaymiz. Faylni bo‘lib yuklang.');
      const errors = [], text = stem.join(' ').trim();
      if (!text) errors.push('Savol matni bo‘sh');
      if (choices.length < 2 || choices.length > 12) errors.push('2–12 ta javob varianti kerak');
      if (choices.some(c => !c.text)) errors.push('Bo‘sh javob varianti bor');
      if (choices.filter(c => c.correct).length !== 1) errors.push('Aynan bitta to‘g‘ri javobni + bilan belgilang');
      if (new Set(choices.map(c => c.text.toLowerCase().trim())).size !== choices.length) errors.push('Takroriy javob variantlari bor');
      questions.push({ id: questions.length + 1, text, choices, line, errors });
      stem = []; choices = [];
    }
    lines.forEach((source, i) => {
      const raw = source.trim();
      if (!raw) { blank = true; return; }
      if (question.test(raw)) { flush(); line = i + 1; stem.push(raw.replace(question, '').trim()); blank = false; return; }
      const c = strip(raw), explicit = label.test(raw) || bullet.test(raw) || c.correct;
      if (!stem.length) { line = i + 1; stem.push(raw); }
      else if (blank && choices.length && !explicit) { flush(); line = i + 1; stem.push(raw); }
      else if (!explicit && choices.length && /^\s{2}/.test(source)) { choices[choices.length - 1].text += ' ' + raw; }
      else choices.push(c);
      blank = false;
    });
    flush();
    const seen = new Set();
    for (const q of questions) {
      const normalized = q.text.toLowerCase().replace(/\s+/g, ' ');
      if (seen.has(normalized)) warnings.push(`${q.line}-qator: savol takrorlangan`);
      seen.add(normalized);
    }
    if (!questions.length) warnings.push('Savollar topilmadi. Namuna formatiga qarang.');
    return { questions, warnings, valid: questions.filter(q => !q.errors.length) };
  }
  function shuffle(items) {
    const list = items.slice();
    for (let i = list.length - 1; i > 0; i--) {
      const sample = new Uint32Array(1), bound = i + 1, ceiling = Math.floor(4294967296 / bound) * bound;
      do { root.crypto.getRandomValues(sample); } while (sample[0] >= ceiling);
      const j = sample[0] % bound; [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  // Bound DOCX expansion before mammoth unzips it. Reject ZIP64/encrypted archives.
  function checkDocx(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 22 || view.getUint32(0, true) !== 0x04034b50) throw new Error('Bu to‘g‘ri DOCX fayl emas.');
    let end = -1;
    for (let i = view.byteLength - 22; i >= Math.max(0, view.byteLength - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === view.byteLength) { end = i; break; }
    }
    if (end < 0) throw new Error('DOCX arxivi buzilgan.');
    const count = view.getUint16(end + 10, true), centralSize = view.getUint32(end + 12, true);
    let offset = view.getUint32(end + 16, true), total = 0, hasDocument = false;
    if (count > 2000 || offset + centralSize > end || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw new Error('DOCX juda murakkab yoki hajmi katta.');
    for (let i = 0; i < count; i++) {
      if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw new Error('DOCX arxivi buzilgan.');
      if (view.getUint16(offset + 8, true) & 1) throw new Error('Parolli DOCX qo‘llanmaydi.');
      const size = view.getUint32(offset + 24, true), nameLength = view.getUint16(offset + 28, true);
      const next = offset + 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
      total += size;
      if (size === 0xffffffff || total > 40000000 || next > end) throw new Error('DOCX ochilgandagi hajmi 40 MB dan oshmasin.');
      const name = new TextDecoder().decode(new Uint8Array(buffer, offset + 46, nameLength));
      if (name === 'word/document.xml') hasDocument = true;
      offset = next;
    }
    if (!hasDocument) throw new Error('Word hujjati topilmadi. DOCX formatida qayta saqlang.');
  }
  root.ZinaParser = { parse, shuffle, checkDocx };
})(globalThis);
