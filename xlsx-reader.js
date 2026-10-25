/*
 * Chhota offline .xlsx reader (koi library ya internet nahi chahiye).
 * Browser ke built-in DecompressionStream se zip kholta hai.
 *
 * readXlsx(arrayBuffer) -> [{ name: "Sheet1", rows: [[cell, cell, ...], ...] }, ...]
 */
(function (root) {
  'use strict';

  function u16(v, o) { return v.getUint16(o, true); }
  function u32(v, o) { return v.getUint32(o, true); }

  async function inflateRaw(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  // Zip ki saari files {naam: Uint8Array} ki shakal mein
  async function unzip(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (u32(view, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Yeh sahi .xlsx file nahi lag rahi.');
    const count = u16(view, eocd + 10);
    let p = u32(view, eocd + 16);
    const dec = new TextDecoder('utf-8');
    const files = {};
    for (let n = 0; n < count; n++) {
      if (u32(view, p) !== 0x02014b50) break;
      const method = u16(view, p + 10);
      const csize = u32(view, p + 20);
      const nameLen = u16(view, p + 28);
      const extraLen = u16(view, p + 30);
      const commentLen = u16(view, p + 32);
      const localOff = u32(view, p + 42);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + commentLen;

      if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name)) continue;

      const lNameLen = u16(view, localOff + 26);
      const lExtraLen = u16(view, localOff + 28);
      const start = localOff + 30 + lNameLen + lExtraLen;
      const raw = bytes.subarray(start, start + csize);
      files[name] = method === 0 ? raw : await inflateRaw(raw);
    }
    return files;
  }

  function decodeEntities(s) {
    return s.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, function (m, e) {
      switch (e) {
        case 'lt': return '<';
        case 'gt': return '>';
        case 'amp': return '&';
        case 'quot': return '"';
        case 'apos': return "'";
      }
      const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return String.fromCodePoint(code);
    });
  }

  function textOf(xml) {
    // <t>...</t> ke saare tukde jorna (phonetic <rPh> chhor kar)
    xml = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
    let out = '';
    const re = /<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g;
    let m;
    while ((m = re.exec(xml))) out += m[1] || '';
    return decodeEntities(out);
  }

  function colIndex(ref) {
    const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
    let n = 0;
    for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }

  function parseShared(xml) {
    const list = [];
    const re = /<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g;
    let m;
    while ((m = re.exec(xml))) list.push(m[1] ? textOf(m[1]) : '');
    return list;
  }

  function parseSheet(xml, shared) {
    const rows = [];
    const rowRe = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
    let rm, autoRow = 0;
    while ((rm = rowRe.exec(xml))) {
      const rAttr = /\br="(\d+)"/.exec(rm[1]);
      const rowNo = rAttr ? parseInt(rAttr[1], 10) - 1 : autoRow;
      autoRow = rowNo + 1;
      const row = [];
      const body = rm[2] || '';
      const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cm, autoCol = 0;
      while ((cm = cellRe.exec(body))) {
        const attrs = cm[1];
        const refM = /\br="([A-Z]+\d+)"/i.exec(attrs);
        const col = refM ? colIndex(refM[1]) : autoCol;
        autoCol = col + 1;
        const typeM = /\bt="(\w+)"/.exec(attrs);
        const type = typeM ? typeM[1] : 'n';
        const inner = cm[2] || '';
        let value = '';
        if (type === 'inlineStr') {
          value = textOf(inner);
        } else {
          const vM = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner);
          const v = vM ? decodeEntities(vM[1]) : '';
          if (type === 's') value = shared[parseInt(v, 10)] || '';
          else if (type === 'str' || type === 'e') value = v;
          else if (type === 'b') value = v === '1';
          else value = v === '' ? '' : Number(v);
        }
        row[col] = value;
      }
      rows[rowNo] = row;
    }
    // khali jagah ko '' se bharna
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] || [];
      const full = [];
      for (let j = 0; j < r.length; j++) full[j] = r[j] === undefined ? '' : r[j];
      out.push(full);
    }
    return out;
  }

  async function readXlsx(buffer) {
    const files = await unzip(buffer);
    const dec = new TextDecoder('utf-8');
    const get = function (n) { return files[n] ? dec.decode(files[n]) : null; };

    const shared = get('xl/sharedStrings.xml') ? parseShared(get('xl/sharedStrings.xml')) : [];

    // Sheets ki tarteeb: workbook.xml + rels
    const sheets = [];
    const wb = get('xl/workbook.xml');
    const rels = get('xl/_rels/workbook.xml.rels');
    if (wb && rels) {
      const relMap = {};
      const relRe = /<Relationship\b([^>]*?)\/?>/g;
      let m;
      while ((m = relRe.exec(rels))) {
        const id = /\bId="([^"]+)"/.exec(m[1]);
        const target = /\bTarget="([^"]+)"/.exec(m[1]);
        if (id && target) relMap[id[1]] = target[1];
      }
      const shRe = /<sheet\b([^>]*?)\/?>/g;
      while ((m = shRe.exec(wb))) {
        const name = /\bname="([^"]*)"/.exec(m[1]);
        const rid = /\br:id="([^"]+)"/.exec(m[1]);
        const state = /\bstate="([^"]+)"/.exec(m[1]);
        if (!name || !rid || !relMap[rid[1]]) continue;
        if (state && state[1] !== 'visible') continue;
        let path = relMap[rid[1]].replace(/^\//, '');
        if (!path.startsWith('xl/')) path = 'xl/' + path;
        sheets.push({ name: decodeEntities(name[1]), path: path });
      }
    }
    if (!sheets.length) {
      Object.keys(files).filter(function (n) { return /^xl\/worksheets\//.test(n); }).sort()
        .forEach(function (n, i) { sheets.push({ name: 'Sheet' + (i + 1), path: n }); });
    }

    const result = [];
    sheets.forEach(function (s) {
      const xml = get(s.path);
      if (xml) result.push({ name: s.name, rows: parseSheet(xml, shared) });
    });
    return result;
  }

  // Simple CSV bhi chal jaye
  function readCsv(text) {
    const rows = [];
    let row = [], cur = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = ''; rows.push(row); row = [];
      } else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.map(function (r) {
      return r.map(function (v) { return v !== '' && !isNaN(Number(v)) ? Number(v) : v; });
    });
  }

  root.readXlsx = readXlsx;
  root.readCsv = readCsv;
  if (typeof module !== 'undefined') module.exports = { readXlsx: readXlsx, readCsv: readCsv };
})(typeof window !== 'undefined' ? window : globalThis);
