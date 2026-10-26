(function () {
  'use strict';

  // ---- Default total marks (yahan se badal sakte hain) ----
  var DEFAULT_TOTALS = { english: 100, math: 100, science: 100, islamiat: 75, computers: 75, urdu: 100 };
  var FALLBACK_TOTAL = 100;

  // ---- BISE Lahore (Punjab Board) Official Grading System ----
  var GRADES = [
    [80, 'A+', 'Exceptional'],
    [70, 'A',  'Excellent'],
    [60, 'B',  'Very Good'],
    [50, 'C',  'Good'],
    [40, 'D',  'Fair'],
    [-1, 'E',  'Satisfactory']      // -1 = Pass % (33% se 39.99%)
  ];
  var GRADE_U = ['F', 'Fail'];

  var COLS = {
    roll:     ['rollno', 'roll', 'rollnumber', 'rno', 'regno'],
    name:     ['name', 'studentname', 'student'],
    father:   ['fathername', 'father', 'guardian', 'guardianname'],
    cls:      ['class', 'classname'],
    position: ['position', 'pos', 'rank'],
    remarks:  ['remarks', 'remark', 'comments']
  };
  var IGNORE = ['srno', 'sno', 'serial', 'total', 'totalmarks', 'obtained', 'obtainedmarks', 'grandtotal',
                'percentage', 'percent', 'result', 'grade', 'status', ''];

  var $ = function (id) { return document.getElementById(id); };
  var state = {
    students: [], allCols: {}, classes: [], classMap: {},
    logoL: '', logoR: ''
  };

  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Math.round(n * 100) / 100; }
  function subjKey(s) { return s.src || norm(s.name); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- Urdu Translations & Dictionary ----------
  var UR_SUBJ = {
    english: 'انگریزی',
    math: 'ریاضی',
    mathematics: 'ریاضی',
    maths: 'ریاضی',
    science: 'سائنس',
    islamiat: 'اسلامیات',
    islamyat: 'اسلامیات',
    islamicstudies: 'اسلامیات',
    computers: 'کمپیوٹر',
    computer: 'کمپیوٹر',
    urdu: 'اردو',
    pakstudies: 'مطالعہ پاکستان',
    pakistanstudies: 'مطالعہ پاکستان',
    drawing: 'ڈرائنگ',
    art: 'ڈرائنگ / آرٹ',
    history: 'تاریخ',
    geography: 'جغرافیہ',
    generalscience: 'جنرل سائنس',
    quran: 'قرآن مجید',
    nazra: 'ناظرہ قرآن',
    tarjuma: 'ترجمۃ القرآن',
    socialstudies: 'سوشل اسٹڈیز',
    sstudies: 'سوشل اسٹڈیز',
    ethics: 'اخلاقیات',
    physicaleducation: 'جسمانی تعلیم',
    pt: 'جسمانی تعلیم'
  };

  function toUrduSubj(name) {
    if (!name) return '';
    var k = norm(name);
    return UR_SUBJ[k] || name;
  }

  var UR_GRADES = {
    'Exceptional': 'نمایاں کامیابی',
    'Excellent': 'بہترین',
    'Very Good': 'بہت اچھا',
    'Good': 'اچھا',
    'Fair': 'مناسب',
    'Satisfactory': 'تسلی بخش',
    'Fail': 'فیل'
  };

  function toUrduPos(pos) {
    if (!pos) return '';
    var p = String(pos).trim().toLowerCase();
    if (p === '1st' || p === '1') return 'اول (1st)';
    if (p === '2nd' || p === '2') return 'دوم (2nd)';
    if (p === '3rd' || p === '3') return 'سوم (3rd)';
    return pos;
  }

  // ---------- Settings yaad rakhna ----------
  function saveSettings() {
    try {
      localStorage.setItem('rc_settings', JSON.stringify({
        school: $('school').value, address: $('address').value, title: $('title').value,
        passPct: $('passPct').value, optPos: $('optPos').checked,
        posMethod: $('posMethod') ? $('posMethod').value : 'rank',
        cardLang: $('cardLang') ? $('cardLang').value : 'en',
        b1: $('b1').value, b2: $('b2').value, b3: $('b3').value
      }));
    } catch (e) {}
  }
  function loadSettings() {
    try {
      var s = JSON.parse(localStorage.getItem('rc_settings') || 'null');
      if (s) {
        $('school').value = s.school; $('address').value = s.address; $('title').value = s.title;
        $('passPct').value = s.passPct; $('optPos').checked = s.optPos !== false;
        if (s.posMethod && $('posMethod')) $('posMethod').value = s.posMethod;
        if (s.cardLang && $('cardLang')) $('cardLang').value = s.cardLang;
        $('b1').value = s.b1; $('b2').value = s.b2; $('b3').value = s.b3;
      }
      var l = localStorage.getItem('rc_logoL'), r = localStorage.getItem('rc_logoR');
      state.logoL = l || '';
      state.logoR = r || '';
    } catch (e) {}
  }

  function loadClassCfg() {
    try { return JSON.parse(localStorage.getItem('rc_classcfg') || '{}') || {}; } catch (e) { return {}; }
  }
  function saveClassCfg() {
    try {
      var o = loadClassCfg();
      state.classes.forEach(function (c) { o[c.key] = { label: c.label, subjects: c.subjects }; });
      localStorage.setItem('rc_classcfg', JSON.stringify(o));
    } catch (e) {}
  }
  function forgetClassCfg(key) {
    try { var o = loadClassCfg(); delete o[key]; localStorage.setItem('rc_classcfg', JSON.stringify(o)); } catch (e) {}
  }

  function setStatus(msg, cls) {
    var el = $('status'); el.textContent = msg || ''; el.className = cls || '';
  }

  // ---------- Excel parhna ----------
  function parseSheet(sheet) {
    var rows = sheet.rows.filter(function (r) { return r && r.some(function (c) { return String(c).trim() !== ''; }); });
    if (!rows.length) return null;

    var hIdx = 0;
    for (var i = 0; i < Math.min(rows.length, 10); i++) {
      if (rows[i].some(function (c) { return COLS.name.indexOf(norm(c)) >= 0; })) { hIdx = i; break; }
    }
    var header = rows[hIdx], map = {}, subjects = [], seen = {};
    header.forEach(function (h, idx) {
      var n = norm(h), found = false;
      Object.keys(COLS).forEach(function (k) {
        if (!found && map[k] === undefined && COLS[k].indexOf(n) >= 0) { map[k] = idx; found = true; }
      });
      if (found || IGNORE.indexOf(n) >= 0) return;
      var label = String(h).trim();
      var m = /^(.*?)\s*[\(\[]\s*(\d+(?:\.\d+)?)\s*[\)\]]\s*$/.exec(label);
      var total = null;
      if (m) { label = m[1].trim(); total = Number(m[2]); }
      var key = norm(label);
      if (!key || seen[key]) return;
      seen[key] = true;
      subjects.push({ col: idx, name: label, total: total, key: key });
    });
    if (map.name === undefined) return { error: 'Sheet "' + sheet.name + '" mein "Name" column nahi mila.' };

    var order = subjects.map(function (s) { return s.key; });
    var students = [];
    for (var r = hIdx + 1; r < rows.length; r++) {
      var row = rows[r];
      var nm = String(row[map.name] == null ? '' : row[map.name]).trim();
      if (!nm) continue;
      var marks = {};
      subjects.forEach(function (s) {
        var v = row[s.col];
        if (v === undefined || v === null || String(v).trim() === '') { marks[s.key] = { na: true }; return; }
        if (typeof v === 'number') { marks[s.key] = { v: v }; return; }
        var t = String(v).trim();
        marks[s.key] = !isNaN(Number(t)) ? { v: Number(t) } : { absent: true };
      });
      var clsVal = map.cls !== undefined ? String(row[map.cls] == null ? '' : row[map.cls]).trim() : '';
      students.push({
        sheet: sheet.name,
        roll: map.roll !== undefined ? row[map.roll] : '',
        name: nm,
        father: map.father !== undefined ? String(row[map.father] == null ? '' : row[map.father]).trim() : '',
        cls: clsVal || sheet.name,
        position: map.position !== undefined ? String(row[map.position] == null ? '' : row[map.position]).trim() : '',
        remarks: map.remarks !== undefined ? String(row[map.remarks] == null ? '' : row[map.remarks]).trim() : '',
        marks: marks,
        cols: order
      });
    }
    return { subjects: subjects, students: students };
  }

  function build(sheets) {
    var allCols = {}, bracket = {}, students = [], errors = [], classOrder = [], byClass = {};
    sheets.forEach(function (sh) {
      var p = parseSheet(sh);
      if (!p) return;
      if (p.error) { errors.push(p.error); return; }
      p.subjects.forEach(function (s) {
        if (!allCols[s.key]) allCols[s.key] = s.name;
        if (s.total != null && bracket[s.key] === undefined) bracket[s.key] = s.total;
      });
      p.students.forEach(function (st) {
        students.push(st);
        if (!byClass[st.cls]) { byClass[st.cls] = []; classOrder.push(st.cls); }
        byClass[st.cls].push(st);
      });
    });

    var saved = loadClassCfg();
    var classes = classOrder.map(function (key) {
      var sts = byClass[key];
      var defaults = sts[0].cols.filter(function (k) {
        return sts.some(function (st) { return st.marks[k] && !st.marks[k].na; });
      }).map(function (k) {
        var t = bracket[k] !== undefined ? bracket[k] : (DEFAULT_TOTALS[k] !== undefined ? DEFAULT_TOTALS[k] : FALLBACK_TOTAL);
        return { src: k, name: allCols[k], total: t };
      });
      var c = { key: key, label: key, count: sts.length, defaults: defaults, subjects: clone(defaults), open: false };
      if (saved[key] && saved[key].subjects) { c.label = saved[key].label || key; c.subjects = saved[key].subjects; }
      return c;
    });
    if (classes.length) classes[0].open = true;
    return { students: students, allCols: allCols, classes: classes, errors: errors };
  }

  // ---------- Class / subject editor ----------
  function srcInfo(s) {
    var k = subjKey(s);
    return state.allCols[k]
      ? { ok: true, text: 'Excel column: ' + state.allCols[k] }
      : { ok: false, text: 'Excel mein is naam ka column nahi, card par khali rahega' };
  }

  function renderClasses() {
    var host = $('classesHolder');
    if (!host) return;
    if (!state.classes.length) {
      host.className = 'hint';
      host.textContent = 'Excel upload karne ke baad yahan har class ke subjects aa jayenge. Aap subject ka naam, total marks badal sakte hain, subject hata sakte hain ya naya add kar sakte hain.';
      return;
    }
    host.className = '';
    host.innerHTML = state.classes.map(function (c, ci) {
      var rows = c.subjects.map(function (s, si) {
        var info = srcInfo(s);
        return '<tr><td><input type="text" class="sname" data-ci="' + ci + '" data-si="' + si + '" value="' + esc(s.name) + '"></td>' +
          '<td><input type="number" class="stotal" min="1" data-ci="' + ci + '" data-si="' + si + '" value="' + s.total + '"></td>' +
          '<td class="src' + (info.ok ? '' : ' no') + '">' + esc(info.text) + '</td>' +
          '<td><button class="x" title="Subject hatayen" data-act="del" data-ci="' + ci + '" data-si="' + si + '">&#10005;</button></td></tr>';
      }).join('');
      return '<details class="cls" data-ci="' + ci + '"' + (c.open ? ' open' : '') + '><summary>Class: ' + esc(c.label) +
        '<span>' + c.count + ' students, ' + c.subjects.length + ' subjects</span></summary><div class="cbody">' +
        '<label>Card par class ka naam</label><input type="text" class="clabel" data-ci="' + ci + '" value="' + esc(c.label) + '" style="max-width:260px">' +
        '<table class="subj"><thead><tr><th>Subject ka naam</th><th>Total marks</th><th>Marks kahan se</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn small" data-act="add" data-ci="' + ci + '">+ Subject add karein</button>' +
          '<button class="btn alt small" data-act="reset" data-ci="' + ci + '">Excel wali settings par wapis</button></div>' +
        '</div></details>';
    }).join('');
  }

  $('classesHolder').addEventListener('input', function (e) {
    var t = e.target, ci = t.dataset.ci;
    if (ci === undefined) return;
    var c = state.classes[Number(ci)];
    if (t.classList.contains('clabel')) {
      c.label = t.value;
    } else if (t.classList.contains('sname')) {
      var s = c.subjects[Number(t.dataset.si)];
      s.name = t.value;
      var cell = t.closest('tr').querySelector('.src'), info = srcInfo(s);
      cell.textContent = info.text; cell.className = 'src' + (info.ok ? '' : ' no');
    } else if (t.classList.contains('stotal')) {
      var v = Number(t.value);
      if (!(v > 0)) return;
      c.subjects[Number(t.dataset.si)].total = v;
    } else return;
    saveClassCfg(); render();
  });

  $('classesHolder').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var c = state.classes[Number(b.dataset.ci)], act = b.dataset.act;
    if (act === 'del') c.subjects.splice(Number(b.dataset.si), 1);
    else if (act === 'add') c.subjects.push({ src: null, name: 'New Subject', total: 100 });
    else if (act === 'reset') { c.subjects = clone(c.defaults); c.label = c.key; forgetClassCfg(c.key); }
    c.open = true;
    saveClassCfg(); renderClasses(); render();
    if (act === 'add') {
      var inputs = $('classesHolder').querySelectorAll('input.sname[data-ci="' + b.dataset.ci + '"]');
      var last = inputs[inputs.length - 1]; if (last) { last.focus(); last.select(); }
    }
  });

  $('classesHolder').addEventListener('toggle', function (e) {
    var d = e.target; if (d.tagName !== 'DETAILS') return;
    var c = state.classes[Number(d.dataset.ci)]; if (c) c.open = d.open;
  }, true);

  // ---------- Hisaab kitaab (Lahore Board) ----------
  function gradeFor(pct, pass, passed) {
    if (!passed) return GRADE_U;
    for (var i = 0; i < GRADES.length; i++) {
      var min = GRADES[i][0] === -1 ? pass : GRADES[i][0];
      if (pct >= min) return [GRADES[i][1], GRADES[i][2]];
    }
    return GRADE_U;
  }

  function compute() {
    var pass = Number($('passPct').value) || 0;
    var b1 = Number($('b1').value) || 80, b2 = Number($('b2').value) || 70, b3 = Number($('b3').value) || 60;
    var showPos = $('optPos').checked;
    var posMethod = ($('posMethod') && $('posMethod').value) || 'rank';
    var warnings = [];

    // Step 1: Har bachay ke marks aur result calculate karein
    var list = state.students.map(function (st) {
      var c = state.classMap[st.cls];
      var rows = [], totalMax = 0, totalGot = 0, failed = 0, counted = 0;
      (c ? c.subjects : []).forEach(function (subj) {
        var key = subjKey(subj);
        if (st.cols.indexOf(key) < 0) {
          rows.push({ subj: subj.name, max: subj.total, got: '', pct: '', res: '' });
          return;
        }
        var m = st.marks[key];
        if (!m || m.na) return;
        var max = subj.total;
        counted++; totalMax += max;
        if (m.absent) { rows.push({ subj: subj.name, max: max, got: 'Abs', pct: '', res: 'Fail' }); failed++; return; }
        if (m.v > max) warnings.push(st.name + ' (' + c.label + ') ka ' + subj.name + ': ' + m.v + ' marks, jabke total ' + max + ' hai.');
        if (m.v < 0) warnings.push(st.name + ' (' + c.label + ') ka ' + subj.name + ' mein negative marks hain.');
        var p = max ? (m.v / max) * 100 : 0;
        var ok = p >= pass;
        if (!ok) failed++;
        totalGot += m.v;
        rows.push({ subj: subj.name, max: max, got: m.v, pct: fmt(p) + '%', res: ok ? 'Pass' : 'Fail' });
      });
      if (!c) warnings.push(st.name + ' ki class nahi mili.');
      else if (!counted) warnings.push(st.name + ' (' + c.label + ') ke koi marks nahi mile.');
      var pct = totalMax ? fmt((totalGot / totalMax) * 100) : 0;
      var passed = counted > 0 && failed <= 1 && pct >= pass;
      var g = gradeFor(pct, pass, passed);
      
      // Position eligibility:
      // Must be overall pass AND 0 failed subjects (agar 1 subject mein fail ho to position disable rahegi)
      var canGetPosition = showPos && passed && (failed === 0);

      return {
        st: st, label: c ? c.label : st.cls, rows: rows, totalMax: totalMax, totalGot: fmt(totalGot),
        pct: pct, pass: passed, failed: failed, canGetPosition: canGetPosition,
        grade: g[0], gradeText: g[1], position: ''
      };
    });

    // Step 2: Position assign karein
    if (showPos) {
      if (posMethod === 'rank') {
        // Real Class Toppers (1st, 2nd, 3rd)
        var byClass = {};
        list.forEach(function (r) {
          if (!byClass[r.label]) byClass[r.label] = [];
          byClass[r.label].push(r);
        });

        Object.keys(byClass).forEach(function (cls) {
          var inClass = byClass[cls];
          // Sirf wo eligible jinke 0 subjects fail hain aur pass % poora hai
          var eligible = inClass.filter(function (r) { return r.canGetPosition && r.pct >= pass; });
          eligible.sort(function (a, b) {
            if (b.totalGot !== a.totalGot) return b.totalGot - a.totalGot;
            return b.pct - a.pct;
          });

          // Distinct scores list for ties
          var distinctScores = [];
          eligible.forEach(function (r) {
            if (distinctScores.indexOf(r.totalGot) === -1) distinctScores.push(r.totalGot);
          });

          var rankNames = ['1st', '2nd', '3rd'];
          eligible.forEach(function (r) {
            var rankIdx = distinctScores.indexOf(r.totalGot);
            if (rankIdx >= 0 && rankIdx < 3) {
              r.position = rankNames[rankIdx];
            }
          });
        });
      } else {
        // Percentage Slabs (80%+ 1st, 70%+ 2nd, 60%+ 3rd)
        list.forEach(function (r) {
          if (r.canGetPosition) {
            r.position = r.pct >= b1 ? '1st' : r.pct >= b2 ? '2nd' : r.pct >= b3 ? '3rd' : '';
          }
        });
      }
    }

    // Step 3: Excel override (agar Excel sheet mein pehle se position column mein value ho)
    list.forEach(function (r) {
      if (r.st.position) r.position = r.st.position;
    });

    return { list: list, warnings: warnings };
  }

  // ---------- Card banana ----------
  function logoImg(src) {
    if (!src) return '<div class="logo hidden"></div>';
    return '<img class="logo" src="' + esc(src) + '" alt="" onerror="this.classList.add(\'hidden\')">';
  }

  function cardHtml(r) {
    var st = r.st, n = r.rows.length;
    var isUrdu = $('cardLang') && $('cardLang').value === 'ur';
    var rh = isUrdu
      ? (n <= 6 ? 10.8 : n <= 8 ? 9.5 : n <= 10 ? 8.2 : 7)
      : (n <= 6 ? 12 : n <= 8 ? 10.2 : n <= 10 ? 8.6 : 7);

    var rowsHtml = r.rows.map(function (x) {
      var sTitle = isUrdu ? toUrduSubj(x.subj) : x.subj;
      var sRes = isUrdu ? (x.res === 'Pass' ? 'پاس' : 'فیل') : x.res;
      var sGot = x.got === 'Abs' ? (isUrdu ? '<span class="fail">غیر حاضر</span>' : '<span class="fail">Abs</span>') : x.got;
      return '<tr><td class="subj">' + esc(sTitle) + '</td><td>' + x.max + '</td><td>' +
        sGot + '</td><td>' + x.pct +
        '</td><td class="res' + (x.res === 'Fail' ? ' fail' : '') + '">' + sRes + '</td></tr>';
    }).join('');

    var remarksText = st.remarks ? '<div class="rtext">' + esc(st.remarks) + '</div>' : '';

    var posDisplay = '';
    if (r.position) {
      var pText = isUrdu ? toUrduPos(r.position) : r.position;
      posDisplay = '<span class="v">' + esc(pText) + '</span>';
    } else {
      posDisplay = '<span class="pline"></span>';
    }

    var gradeDesc = isUrdu ? (UR_GRADES[r.gradeText] || r.gradeText) : r.gradeText;

    var infoHtml = isUrdu
      ? '<div><span class="k">نام طالب علم</span> : <span class="v">' + esc(st.name) + '</span></div>' +
        '<div><span class="k kr">ولدیت</span> : <span class="v">' + esc(st.father) + '</span></div>' +
        '<div><span class="k">جماعت</span> : <span class="v">' + esc(r.label) + '</span></div>' +
        '<div><span class="k kr">پوزیشن</span> : ' + posDisplay + '</div>' +
        '<div><span class="k">رول نمبر</span> : <span class="v">' + esc(st.roll) + '</span></div>' +
        '<div><span class="k kr">گریڈ</span> : <span class="g">' + esc(r.grade) + '</span> <span class="gd">(' + esc(gradeDesc) + ')</span></div>'
      : '<div><span class="k">Student Name</span> : <span class="v">' + esc(st.name) + '</span></div>' +
        '<div><span class="k kr">Father Name</span> : <span class="v">' + esc(st.father) + '</span></div>' +
        '<div><span class="k">Class</span> : <span class="v">' + esc(r.label) + '</span></div>' +
        '<div><span class="k kr">Position</span> : ' + posDisplay + '</div>' +
        '<div><span class="k">Roll No</span> : <span class="v">' + esc(st.roll) + '</span></div>' +
        '<div><span class="k kr">Grade</span> : <span class="g">' + esc(r.grade) + '</span> <span class="gd">(' + esc(gradeDesc) + ')</span></div>';

    var tableHead = isUrdu
      ? '<tr><th style="width:32%">مضامین</th><th>کل<br>نمبر</th><th>حاصل کردہ<br>نمبر</th><th>%</th><th>نتیجہ</th></tr>'
      : '<tr><th style="width:30%">Subjects</th><th>Total<br>Marks</th><th>Obtain<br>Marks</th><th>%</th><th>Result</th></tr>';

    var totalRes = isUrdu
      ? (r.pass ? 'پاس (PASS)' : 'فیل (FAIL)')
      : (r.pass ? 'PASS' : 'FAIL');

    var totalLabel = isUrdu ? 'کل (Total)' : 'Total';

    var signsHtml = isUrdu
      ? '<div class="signs"><div class="s">دستخط کلاس انچارج: <span class="ln"></span></div><div class="s">دستخط ہیڈ ماسٹر / پرنسپل: <span class="ln"></span></div></div>'
      : '<div class="signs"><div class="s">Teacher Sign: <span class="ln"></span></div><div class="s">Principal Sign: <span class="ln"></span></div></div>';

    var remarksLabel = isUrdu ? 'کیفیات / ریمارکس:' : 'Remarks:';

    var l2Class = 'l2' + (isUrdu ? ' urdu-card' : '');
    var l2Attr = isUrdu ? ' dir="rtl"' : '';

    var cardRollDisplay = st.roll ? ('Roll No: <b>' + esc(st.roll) + '</b>') : '';
    var cardNameDisplay = st.name ? (' | <b>' + esc(st.name) + '</b>') : '';
    var cardClassDisplay = r.label ? (' (' + esc(r.label) + ')') : '';

    return '<div class="page-card-container" data-roll="' + esc(st.roll || '') + '" data-name="' + esc(st.name || '') + '">' +
      '<div class="card-bar noprint">' +
        '<div class="card-bar-info">' +
          '<span>🎓 ' + cardRollDisplay + cardNameDisplay + cardClassDisplay + '</span>' +
        '</div>' +
        '<button type="button" class="btn-single-print" title="Sirf is bachay ka result card print ya save karein">🖨️ Sirf Yeh Card Print Karein</button>' +
      '</div>' +
      '<section class="page"><div class="frame"><div class="l1"><div class="' + l2Class + '"' + l2Attr + ' style="--rh:' + rh + 'mm">' +
      (state.logoL ? '<img class="wm" src="' + esc(state.logoL) + '" alt="" onerror="this.style.display=\'none\'">' : '') +
      '<div class="head">' + logoImg(state.logoL) +
        '<div class="txt"><h1>' + esc($('school').value) + '</h1><p>' + esc($('address').value) + '</p></div>' +
        logoImg(state.logoR) + '</div>' +
      '<div class="title">' + esc($('title').value) + '</div><div class="band"></div>' +
      '<div class="info">' + infoHtml + '</div>' +
      '<table class="marks"><thead>' + tableHead + '</thead><tbody>' +
        rowsHtml +
        '<tr class="total"><td>' + totalLabel + '</td><td>' + r.totalMax + '</td><td>' + r.totalGot + '</td><td>' + fmt(r.pct) + '%</td><td' +
          (r.pass ? '' : ' class="fail"') + '>' + totalRes + '</td></tr>' +
      '</tbody></table>' +
      signsHtml +
      '<div class="remarks">' + remarksLabel + '<div class="rl"></div><div class="rl"></div><div class="rl"></div>' + remarksText + '</div>' +
    '</div></div></div></section>' +
    '</div>';
  }

  function updatePosMethodUI() {
    var pm = $('posMethod');
    var sb = $('slabBands');
    if (pm && sb) {
      sb.style.display = pm.value === 'slab' ? 'block' : 'none';
    }
  }

  function updateClassFilterOptions() {
    var cf = $('classFilter');
    if (!cf) return;
    var current = cf.value;
    var opts = '<option value="all">Saari Classes (All)</option>';
    state.classes.forEach(function (c) {
      opts += '<option value="' + esc(c.key) + '">Class: ' + esc(c.label) + ' (' + c.count + ' students)</option>';
    });
    cf.innerHTML = opts;
    if (current && cf.querySelector('option[value="' + current + '"]')) {
      cf.value = current;
    }
  }

  function render() {
    saveSettings();
    updatePosMethodUI();
    var pages = $('pages');
    if (!state.students.length) {
      pages.innerHTML = '<div class="empty noprint">Abhi koi result card nahi. Upar se Excel file chunein.</div>';
      $('printBtn').disabled = true; $('countInfo').textContent = ''; $('warnbox').style.display = 'none';
      renderClasses();
      return;
    }
    var out = compute();
    var cf = $('classFilter');
    var filterVal = cf ? cf.value : 'all';
    var filteredList = (filterVal === 'all')
      ? out.list
      : out.list.filter(function (r) { return r.st.cls === filterVal || r.label === filterVal; });

    var searchInput = $('studentSearch');
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    if (query) {
      filteredList = filteredList.filter(function (r) {
        var roll = String(r.st.roll || '').toLowerCase();
        var name = String(r.st.name || '').toLowerCase();
        var father = String(r.st.father || '').toLowerCase();
        return roll.indexOf(query) !== -1 || name.indexOf(query) !== -1 || father.indexOf(query) !== -1;
      });
      if ($('clearSearchBtn')) $('clearSearchBtn').style.display = 'inline-block';
    } else {
      if ($('clearSearchBtn')) $('clearSearchBtn').style.display = 'none';
    }

    if (!filteredList.length) {
      pages.innerHTML = '<div class="empty noprint" style="padding:40px 20px;">' +
        'Koi bacha nahi mila search query: "<b>' + esc(query) + '</b>"<br>' +
        '<button type="button" class="btn alt small" id="emptyResetBtn" style="margin-top:12px; cursor:pointer;">✕ Search Clear Karein</button>' +
        '</div>';
      var rBtn = $('emptyResetBtn');
      if (rBtn) {
        rBtn.addEventListener('click', function () {
          if (searchInput) searchInput.value = '';
          render();
        });
      }
      $('printBtn').disabled = true;
      $('countInfo').textContent = '0 cards';
      applyZoom();
      return;
    }

    pages.innerHTML = filteredList.map(cardHtml).join('');
    $('printBtn').disabled = false;
    var passed = filteredList.filter(function (r) { return r.pass; }).length;
    var infoText = filteredList.length + ' cards tayyar (' + passed + ' pass, ' + (filteredList.length - passed) + ' fail)';
    if (filterVal !== 'all') infoText += ' [Class: ' + filterVal + ']';
    if (query) infoText += ' [Search: "' + query + '"]';
    $('countInfo').textContent = infoText;

    var wb = $('warnbox');
    if (out.warnings.length) {
      wb.style.display = 'block';
      wb.innerHTML = '<b>Zara dekh lein:</b><ul>' + out.warnings.slice(0, 15).map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') +
        (out.warnings.length > 15 ? '<li>... aur ' + (out.warnings.length - 15) + ' mazeed</li>' : '') + '</ul>';
    } else wb.style.display = 'none';
    applyZoom();
  }

  function applyZoom() {
    var z = Number($('zoom').value);
    $('zoomVal').textContent = z + '%';
    $('pages').style.zoom = z / 100;
  }

  // ---------- Image Compression via Canvas (Fast & Sharp) ----------
  function compressImage(file, maxDim, callback) {
    var fr = new FileReader();
    fr.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        var isPng = /png|webp|svg/i.test(file.type);
        var dataUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88);
        callback(dataUrl);
      };
      img.onerror = function () {
        callback(e.target.result);
      };
      img.src = e.target.result;
    };
    fr.readAsDataURL(file);
  }

  // ---------- Events ----------
  $('fileInput').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (!f) return;
    setStatus('File parh raha hoon...', '');
    var isCsv = /\.csv$/i.test(f.name);
    var fr = new FileReader();
    fr.onerror = function () { setStatus('File khul nahi saki.', 'err'); };
    fr.onload = function () {
      var p = isCsv
        ? Promise.resolve([{ name: f.name.replace(/\.csv$/i, ''), rows: readCsv(fr.result) }])
        : readXlsx(fr.result);
      p.then(function (sheets) {
        var b = build(sheets);
        if (!b.students.length) {
          setStatus(b.errors[0] || 'File mein koi student nahi mila. Header row mein "Name" column hona zaroori hai.', 'err');
          state.students = []; state.classes = []; state.classMap = {}; renderClasses(); render();
          return;
        }
        state.students = b.students; state.allCols = b.allCols; state.classes = b.classes;
        state.classMap = {}; b.classes.forEach(function (c) { state.classMap[c.key] = c; });
        updateClassFilterOptions();
        renderClasses();
        render();
        setStatus('"' + f.name + '" se ' + b.students.length + ' students aur ' + b.classes.length + ' class(es) mile.' +
          (b.errors.length ? ' (' + b.errors.join(' ') + ')' : ''), 'ok');
      }).catch(function (err) {
        setStatus('Excel parhne mein masla: ' + err.message, 'err');
      });
    };
    if (isCsv) fr.readAsText(f); else fr.readAsArrayBuffer(f);
  });

  function logoHandler(inputId, field, storeKey) {
    $(inputId).addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      compressImage(f, 500, function (compressedDataUrl) {
        state[field] = compressedDataUrl;
        try { localStorage.setItem(storeKey, compressedDataUrl); } catch (err) {}
        render();
      });
    });
  }
  logoHandler('logoLInput', 'logoL', 'rc_logoL');
  logoHandler('logoRInput', 'logoR', 'rc_logoR');
  $('logoReset').addEventListener('click', function () {
    state.logoL = ''; state.logoR = '';
    $('logoLInput').value = ''; $('logoRInput').value = '';
    try { localStorage.removeItem('rc_logoL'); localStorage.removeItem('rc_logoR'); } catch (e) {}
    render();
  });

  if ($('classFilter')) $('classFilter').addEventListener('change', render);

  if ($('cardLang')) {
    $('cardLang').addEventListener('change', function () {
      var lang = $('cardLang').value;
      if (lang === 'ur') {
        if ($('title').value === 'Annual Result Card 2025-26') {
          $('title').value = 'سالانہ نتیجہ کارڈ تعلیمی سال 2025-26';
        }
      } else {
        if ($('title').value === 'سالانہ نتیجہ کارڈ تعلیمی سال 2025-26') {
          $('title').value = 'Annual Result Card 2025-26';
        }
      }
      render();
    });
  }

  ['school', 'address', 'title', 'passPct', 'optPos', 'posMethod', 'cardLang', 'b1', 'b2', 'b3'].forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('input', function () { updatePosMethodUI(); render(); });
    el.addEventListener('change', function () { updatePosMethodUI(); render(); });
  });
  function printSingleCard(container) {
    document.body.classList.add('print-single-mode');
    document.querySelectorAll('.page-card-container').forEach(function (c) {
      c.classList.remove('target-single-print');
    });
    container.classList.add('target-single-print');

    window.print();

    var cleaned = false;
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove('print-single-mode');
      container.classList.remove('target-single-print');
      window.removeEventListener('afterprint', cleanup);
    }
    window.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 2500);
  }

  if ($('studentSearch')) {
    $('studentSearch').addEventListener('input', render);
  }
  if ($('clearSearchBtn')) {
    $('clearSearchBtn').addEventListener('click', function () {
      if ($('studentSearch')) $('studentSearch').value = '';
      render();
      if ($('studentSearch')) $('studentSearch').focus();
    });
  }

  $('pages').addEventListener('click', function (e) {
    var btn = e.target.closest('.btn-single-print');
    if (!btn) return;
    var container = btn.closest('.page-card-container');
    if (container) {
      printSingleCard(container);
    }
  });

  $('zoom').addEventListener('input', applyZoom);
  $('printBtn').addEventListener('click', function () { window.print(); });

  loadSettings();
  updatePosMethodUI();
  applyZoom();
})();
