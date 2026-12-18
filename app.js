/* Curso de inglés: versión web estática (sin dependencias externas). */
(function () {
  "use strict";
  var C = window.COURSE;
  var LESSONS = C.LESSONS, MASCOT = C.MASCOT, SUMMARY = C.SUMMARY;
  var N = LESSONS.length;
  var KEY = "curso-de-ingles:v2";

  var st = { cur: 0, vis: { 0: true }, ans: {}, chk: {}, shw: {}, listOpen: window.matchMedia("(min-width: 960px)").matches };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && typeof saved === "object") {
      st.cur = Math.max(0, Math.min(N - 1, saved.cur | 0));
      st.vis = saved.vis || st.vis;
      st.ans = saved.ans || {};
      st.chk = saved.chk || {};
    }
  } catch (e) { /* localStorage no disponible: se sigue sin guardar */ }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ cur: st.cur, vis: st.vis, ans: st.ans, chk: st.chk })); } catch (e) {}
  }

  function norm(s) {
    return String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/[.,;:!?¿¡"“”]/g, " ").replace(/\s+/g, " ").trim();
  }
  function ok(a, v) { return a.some(function (x) { return norm(x) === norm(v); }); }
  function linkOf(line) {
    var sp = line.indexOf(" ");
    var url = sp < 0 ? line : line.slice(0, sp);
    var note = sp < 0 ? "" : line.slice(sp + 1).trim();
    var m = url.match(/^https?:\/\/(?:www\.)?([^\/]+)/);
    var host = m && m[1] ? m[1] : url;
    return { title: note ? host + " " + note : host, href: url };
  }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }

  /* ---------- Mascota: círculo con dos ojos (10 expresiones) ---------- */
  var EYE = "#FFFDF9";
  function ell(cx, cy, rx, ry, rot) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + EYE + '"' + (rot ? ' transform="rotate(' + rot + ' ' + cx + ' ' + cy + ')"' : "") + "/>"; }
  function circ(cx, cy, r) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + EYE + '"/>'; }
  function arc(d) { return '<path d="' + d + '" stroke="' + EYE + '" stroke-width="6" stroke-linecap="round" fill="none"/>'; }
  var EYES = {
    waving: ell(37, 44, 6.5, 10) + ell(63, 44, 6.5, 10),
    happy: arc("M28 51 Q37 37 46 51") + arc("M54 51 Q63 37 72 51"),
    encouraging: arc("M28 45 Q37 53 46 45") + circ(63, 42, 9),
    thinking: ell(45, 39, 5.5, 8) + ell(68, 36, 5.5, 4, -12),
    lookLeft: ell(28, 46, 6, 8.5) + ell(50, 46, 6, 8.5),
    lookRight: ell(50, 46, 6, 8.5) + ell(72, 46, 6, 8.5),
    lookUpLeft: ell(30, 35, 6, 8.5) + ell(52, 35, 6, 8.5),
    shyDown: ell(39, 59, 5.5, 7, 14) + ell(61, 59, 5.5, 7, -14),
    surprised: circ(32, 42, 10.5) + circ(68, 42, 10.5),
    skeptical: ell(37, 47, 8.5, 3.4, 8) + ell(63, 45, 8.5, 2.3, -6)
  };
  function mascot(mood) {
    var w = document.createElement("span");
    w.innerHTML = '<svg class="mascot" viewBox="0 0 100 100" role="img" aria-label="Mascota con expresión ' + mood + '" data-mood="' + mood + '"><circle cx="50" cy="50" r="42" fill="#C45C3E"/>' + (EYES[mood] || EYES.happy) + "</svg>";
    return w.firstChild;
  }

  /* ---------- Bloques ---------- */
  function card(opts, kids) {
    var head = null;
    if (opts.pill || opts.heading) {
      var h2 = opts.heading ? el("h2", { class: opts.big ? "big" : null }, [opts.dot ? el("span", { class: "dot" }) : null, opts.heading]) : null;
      head = el("div", { class: "card-head" }, [
        opts.pill ? el("span", { class: "pill", text: opts.pill }) : null,
        h2 ? el("div", { class: "card-title" }, [h2, opts.action || null]) : null
      ]);
    }
    return el("section", { class: "card" + (opts.inner ? " inner" : "") }, [head].concat(kids || []));
  }
  function bar(pct, alt) {
    var b = el("div", { class: "bar" + (alt ? " alt" : "") }, [el("div")]);
    b.firstChild.style.width = pct + "%";
    return b;
  }

  function renderEx(b) {
    var wrap = el("div");
    function draw() {
      var done = !!st.chk[b.id];
      var gr = 0, rt = 0;
      b.it.forEach(function (x, i) { if (x.a) { gr++; if (ok(x.a, st.ans[b.id + "#" + i] || "")) rt++; } });
      var items = b.it.map(function (it, i) {
        var k2 = b.id + "#" + i;
        var v = st.ans[k2] || "";
        var mark = done && it.a ? (ok(it.a, v) ? el("span", { class: "mark-ok", text: " ✓" }) : el("span", { class: "mark-bad", text: " ✗" })) : null;
        var ctl;
        if (it.o) {
          ctl = el("select", { onchange: function (e) { st.ans[k2] = e.target.value; save(); } },
            [el("option", { value: "", text: "Elegí una opción" })].concat(it.o.map(function (o) { return el("option", { value: o, text: o }); })));
          ctl.value = v;
        } else {
          ctl = el("input", { type: "text", placeholder: "Tu respuesta", value: v, oninput: function (e) { st.ans[k2] = e.target.value; save(); } });
        }
        return el("label", { class: "field" }, [el("span", null, [it.q, mark]), ctl]);
      });
      var btns = el("div", { class: "btns" }, [
        gr > 0 ? el("button", { type: "button", class: "btn primary", text: "Comprobar", onclick: function () { st.chk[b.id] = true; save(); draw(); updateProgress(); } }) : null,
        gr > 0 ? el("button", { type: "button", class: "btn", text: st.shw[b.id] ? "Ocultar respuestas" : "Ver respuestas", onclick: function () { st.shw[b.id] = !st.shw[b.id]; draw(); } }) : null,
        el("button", { type: "button", class: "btn", text: "Borrar", onclick: function () {
          st.chk[b.id] = false; st.shw[b.id] = false;
          Object.keys(st.ans).forEach(function (kk) { if (kk.indexOf(b.id + "#") === 0) delete st.ans[kk]; });
          save(); draw(); updateProgress();
        } })
      ]);
      var status = done && gr > 0 ? el("span", { class: "status " + (rt === gr ? "good" : "warn"), text: rt + " de " + gr + " correctas" }) : null;
      var shown = b.it.filter(function (x) { return x.a; });
      var answers = st.shw[b.id] && shown.length ? el("ul", { class: "answers" }, shown.map(function (x) { return el("li", { text: x.q + " → " + x.a.join(" / ") }); })) : null;
      var c = card({ heading: b.t, pill: "Ejercicio", inner: true }, [
        b.i ? el("p", { text: b.i }) : null,
        el("div", { class: "stack tight" }, items),
        btns, status, answers
      ]);
      wrap.replaceChildren(c);
    }
    draw();
    return wrap;
  }

  function renderBlock(b) {
    switch (b.k) {
      case "p": return el("p", { text: b.t });
      case "ul": return el("ul", null, b.t.map(function (t) { return el("li", { text: t }); }));
      case "nu": return el("ol", null, b.t.map(function (t) { return el("li", { text: t }); }));
      case "tb":
        return el("div", { class: "frame" }, [el("table", null, [
          el("thead", null, [el("tr", null, b.c.map(function (c) { return el("th", { text: c }); }))]),
          el("tbody", null, b.r.map(function (r) { return el("tr", null, r.map(function (c) { return el("td", { text: c }); })); }))
        ])]);
      case "im":
        return el("figure", null, [el("img", { src: b.s, alt: b.alt, loading: "lazy" }), b.cap ? el("figcaption", { text: b.cap }) : null]);
      case "lk":
        return el("div", { class: "links" }, b.u.map(function (u) { var l = linkOf(u); return el("a", { href: l.href, target: "_blank", rel: "noopener noreferrer", text: l.title }); }));
      case "ex": return renderEx(b);
    }
    return null;
  }

  /* ---------- Página ---------- */
  var app = document.getElementById("app");
  var sidebar = document.getElementById("sidebar");
  var mqDesk = window.matchMedia("(min-width: 960px)");
  var progEls = {};

  function counts() {
    var total = 0, right = 0;
    LESSONS.forEach(function (l) { l.b.forEach(function (b) {
      if (b.k === "ex") b.it.forEach(function (it, i) { if (it.a) { total++; if (st.chk[b.id] && ok(it.a, st.ans[b.id + "#" + i] || "")) right++; } });
    }); });
    return { total: total, right: right };
  }
  function updateProgress() {
    var seen = Object.keys(st.vis).length, c = counts();
    progEls.seenT.textContent = "Lecciones vistas: " + seen + " de " + N;
    progEls.seenB.firstChild.style.width = Math.round(seen / N * 100) + "%";
    progEls.rightT.textContent = "Respuestas correctas: " + c.right + " de " + c.total;
    progEls.rightB.firstChild.style.width = (c.total ? Math.round(c.right / c.total * 100) : 0) + "%";
  }

  function go(n) {
    st.cur = Math.max(0, Math.min(N - 1, n));
    st.vis[st.cur] = true;
    save();
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    var cur = st.cur, lesson = LESSONS[cur];
    progEls.seenT = el("p"); progEls.seenB = bar(0);
    progEls.rightT = el("p"); progEls.rightB = bar(0, true);
    var sel = el("select", { id: "goto", onchange: function (e) { go(Number(e.target.value)); } },
      LESSONS.map(function (l, i) { return el("option", { value: String(i), text: (st.vis[i] ? "✓ " : "") + (i + 1) + ". " + l.t }); }));
    sel.value = String(cur);
    var prog = card({ heading: "¡Qué bueno verte por acá!", pill: "Tu progreso" }, [
      el("div", { class: "stack tight" }, [progEls.seenT, progEls.seenB]),
      el("div", { class: "stack tight" }, [progEls.rightT, progEls.rightB]),
      el("label", { class: "field" }, [el("span", { text: "Ir a la lección" }), sel])
    ]);

    var listBody = el("div", { class: "lesson-list" }, LESSONS.map(function (l, i) {
      var b = el("button", { type: "button", class: "btn side-item" + (i === cur ? " active" : ""), "aria-current": i === cur ? "page" : null, onclick: function () { go(i); } }, [
        el("span", { class: "side-num", text: String(i + 1) }),
        el("span", { class: "side-title", text: l.t }),
        st.vis[i] ? el("span", { class: "side-seen", title: "Vista", text: "✓" }) : null
      ]);
      if (i === cur) b.setAttribute("data-active", "1");
      return b;
    }));
    listBody.hidden = !st.listOpen;
    var toggle = el("button", { type: "button", class: "btn quiet list-toggle", "aria-expanded": st.listOpen ? "true" : "false", text: st.listOpen ? "Ocultar" : "Mostrar", onclick: function () {
      st.listOpen = !st.listOpen; listBody.hidden = !st.listOpen; toggle.textContent = st.listOpen ? "Ocultar" : "Mostrar"; toggle.setAttribute("aria-expanded", st.listOpen ? "true" : "false");
    } });
    var list = card({ heading: "Contenido del curso", pill: "Todas las lecciones", inner: true, action: toggle }, [listBody]);

    var groups = [{ h: lesson.t, b: [] }];
    lesson.b.forEach(function (b) { if (b.k === "h") groups.push({ h: b.t, b: [] }); else groups[groups.length - 1].b.push(b); });
    var m = MASCOT[String(cur)];

    var kids = [];
    if (m && m.out) kids.push(el("div", { class: "mascot-row out" }, [el("div", { class: "bubble", text: m.c }), mascot(m.m)]));
    groups.forEach(function (g, gi) {
      var inner = [];
      if (gi === 0 && m && !m.out) inner.push(el("div", { class: "mascot-row in" }, [mascot(m.m), el("div", { class: "bubble", text: m.c })]));
      if (g.b.length) inner.push(el("div", { class: "stack" }, g.b.map(renderBlock)));
      var c = card({ heading: g.h, pill: gi === 0 ? "Lección " + (cur + 1) + " de " + N : null, big: gi === 0, dot: gi > 0 }, inner);
      if (gi === 0) c.setAttribute("data-lesson", String(cur + 1));
      kids.push(c);
    });
    if (SUMMARY[cur]) kids.push(el("aside", { class: "summary" }, [el("span", { class: "pill", text: "Resumen clave" }), el("div", { text: SUMMARY[cur] })]));
    var prevList = sidebar.querySelector(".lesson-list");
    var listScroll = prevList ? prevList.scrollTop : null;
    sidebar.replaceChildren(prog, list);
    if (listScroll != null) listBody.scrollTop = listScroll;
    else {
      var act = listBody.querySelector("[data-active]");
      if (act) listBody.scrollTop = Math.max(0, act.offsetTop - listBody.offsetTop - 60);
    }
    app.replaceChildren.apply(app, kids);
    updateProgress();

    document.getElementById("pos").textContent = (cur + 1) + " / " + N;
    document.getElementById("prev").disabled = cur === 0;
    document.getElementById("next").disabled = cur === N - 1;
    document.title = (cur + 1) + ". " + lesson.t + " · Curso de inglés";
  }

  document.getElementById("prev").addEventListener("click", function () { go(st.cur - 1); });
  document.getElementById("next").addEventListener("click", function () { go(st.cur + 1); });
  st.vis[st.cur] = true;
  render();
  window.CURSO = { go: go, N: N };
})();
