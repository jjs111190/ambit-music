/* Ambit Music — Apple Music 스타일 플레이어 */
(function () {
  "use strict";
  var TRACKS = window.AMBIT_TRACKS || [];
  var CHIPS = [
    { k: "all", label: "전체" },
    { k: "like", label: "좋아요", heart: true },
    { k: "hiphop", label: "힙합·트랩" },
    { k: "rnb", label: "멜로딕 R&B" },
    { k: "city", label: "시티팝·일렉트로" },
    { k: "rock", label: "밴드 록" },
    { k: "ballad", label: "발라드·어쿠스틱" },
    { k: "holiday", label: "홀리데이" }
  ];
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.6v14.8L19 12z" fill="currentColor"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.4" y="5" width="4" height="14" rx="1.1" fill="currentColor"/><rect x="13.6" y="5" width="4" height="14" rx="1.1" fill="currentColor"/></svg>';
  var ICON_PLAY_S = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg>';
  var ICON_PAUSE_S = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.8" y="5" width="3.8" height="14" rx="1" fill="currentColor"/><rect x="13.4" y="5" width="3.8" height="14" rx="1" fill="currentColor"/></svg>';
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  var $ = function (id) { return document.getElementById(id); };
  var audio = $("audio"), sheet = $("sheet"), listEl = $("list"), chipsEl = $("chips");

  var S = {
    idx: -1, playing: false, shuffle: false, repeat: 0,
    chip: "all", q: "", view: "player",
    queue: [], qi: 0, liked: {}, lyrIdx: -1, lyrUser: 0
  };
  var rowEls = [];

  /* ── 화면 모드 (시스템 / 라이트 / 다크) ── */
  var THEME_KEY = "ambit_theme";
  function isDarkNow() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t === "dark") return true;
    if (t === "light") return false;
    return !(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
  }
  function applyTheme(t) {
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", isDarkNow() ? "#000000" : "#ffffff");
  }
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "light" || savedTheme === "dark") applyTheme(savedTheme);
    else applyTheme(null);
  } catch (e) { applyTheme(null); }
  $("themeToggle").addEventListener("click", function () {
    var next = isDarkNow() ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  });

  /* ── 좋아요 (곡마다 개별 키, 읽기만 하고 덮어쓰지 않음) ── */
  TRACKS.forEach(function (t) {
    try { S.liked[t.id] = localStorage.getItem("ambit_like_" + t.id) === "1"; } catch (e) {}
  });

  function fmt(s) {
    s = Math.max(0, Math.round(s || 0));
    return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
  }
  function fmtLong(sec) {
    var m = Math.round(sec / 60);
    return (m >= 60 ? Math.floor(m / 60) + "시간 " : "") + (m % 60) + "분";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }

  /* ── 헤더 숫자 ── */
  var totalSec = TRACKS.reduce(function (a, t) { return a + t.dur; }, 0);
  $("heroCount").textContent = TRACKS.length;
  $("heroTime").textContent = fmtLong(totalSec);
  var railAllEl = $("railAll");
  if (railAllEl) railAllEl.textContent = TRACKS.length;

  function likeCount() { return TRACKS.filter(function (t) { return S.liked[t.id]; }).length; }
  function syncHeroLikes() {
    $("heroLikes").textContent = likeCount();
    var rl = $("railLikes");
    if (rl) rl.textContent = likeCount();
  }
  syncHeroLikes();

  /* ── 필터 칩 ── */
  CHIPS.forEach(function (c) {
    var b = document.createElement("button");
    b.className = "chip" + (c.k === "all" ? " on" : "");
    b.dataset.k = c.k;
    b.innerHTML = (c.heart ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8z" fill="currentColor"/></svg>' : "") +
      esc(c.label) + '<span class="cnt"></span>';
    b.addEventListener("click", function () { selectChip(c.k, true); });
    chipsEl.appendChild(b);
  });

  function selectChip(k, scroll) {
    S.chip = k;
    [].forEach.call(chipsEl.children, function (x) { x.classList.toggle("on", x.dataset.k === k); });
    [].forEach.call(document.querySelectorAll(".rail-item"), function (x) {
      x.classList.toggle("on", x.dataset.k === k);
    });
    if (scroll) {
      var on = chipsEl.querySelector('.chip[data-k="' + k + '"]');
      if (on) chipsEl.scrollTo({ left: Math.max(0, on.offsetLeft - 40), behavior: "smooth" });
    }
    applyFilter();
  }
  [].forEach.call(document.querySelectorAll(".rail-item"), function (b) {
    b.addEventListener("click", function () { selectChip(b.dataset.k, true); });
  });

  function syncChipCounts() {
    [].forEach.call(chipsEl.children, function (b) {
      var k = b.dataset.k, n;
      if (k === "all") n = TRACKS.length;
      else if (k === "like") n = likeCount();
      else n = TRACKS.filter(function (t) { return t.genre === k; }).length;
      b.querySelector(".cnt").textContent = n;
    });
  }

  /* ── 목록 (한 번 만들고 보임/숨김으로 거른다) ── */
  function visible() {
    var q = S.q.trim().toLowerCase();
    return TRACKS.filter(function (t) {
      if (S.chip === "like" && !S.liked[t.id]) return false;
      if (S.chip !== "all" && S.chip !== "like" && t.genre !== S.chip) return false;
      if (q) {
        var hay = (t.title + " " + t.en + " " + t.tag).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function buildRows() {
    var frag = document.createDocumentFragment();
    var pool = {};
    [].forEach.call($("ytPool").querySelectorAll("a[data-i]"), function (a) {
      pool[a.dataset.i] = a;
    });
    TRACKS.forEach(function (t, i) {
      var row = document.createElement("div");
      row.className = "row";
      row.dataset.i = String(i);
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      var sub = (t.en && t.en !== t.title ? esc(t.en) + '<span class="dot">·</span>' : "") +
        esc(t.tag) + '<span class="dot">·</span>' + fmt(t.dur);
      row.innerHTML =
        '<img class="art" src="' + t.cover + '" alt="" loading="lazy">' +
        '<div class="meta"><span class="t">' + esc(t.title) + '</span><span class="s">' + sub + '</span></div>' +
        '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '<div class="acts"><button class="heart' + (S.liked[t.id] ? " on" : "") +
        '" data-like="' + t.id + '" aria-label="좋아요">' + HEART + '</button></div>';
      var a = pool[String(i)];
      if (a) {
        a.classList.add("yt");
        row.querySelector(".acts").appendChild(a);
      }
      rowEls[i] = row;
      frag.appendChild(row);
    });
    listEl.appendChild(frag);
  }

  function applyFilter() {
    var items = visible(), show = {};
    items.forEach(function (t) { show[TRACKS.indexOf(t)] = 1; });
    for (var i = 0; i < rowEls.length; i++) {
      if (rowEls[i]) rowEls[i].hidden = !show[i];
    }
    var emp = $("empty");
    emp.hidden = items.length > 0;
    if (!items.length) {
      emp.innerHTML = (S.chip === "like" && !S.q)
        ? '아직 좋아요한 곡이 없어요.<br>곡 오른쪽 <b>하트</b>를 눌러 모아 보세요.'
        : '찾는 곡이 없어요.';
    }
    $("listCount").textContent = items.length + "곡";
    syncChipCounts();
  }

  listEl.addEventListener("click", function (e) {
    if (e.target.closest("a")) return;
    var h = e.target.closest(".heart");
    if (h) { e.stopPropagation(); toggleLike(h.dataset.like); return; }
    var r = e.target.closest(".row");
    if (!r) return;
    var i = +r.dataset.i;
    S.queue = visible().map(function (t) { return TRACKS.indexOf(t); });
    if (S.shuffle) S.queue = shuffle(S.queue);
    S.qi = Math.max(0, S.queue.indexOf(i));
    setTrack(i, true);
  });
  listEl.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var r = e.target.closest(".row");
    if (!r) return;
    e.preventDefault();
    r.click();
  });

  /* ── 재생 ── */
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }

  function setTrack(i, autoplay) {
    if (i < 0 || i >= TRACKS.length) return;
    S.idx = i;
    var t = TRACKS[i];
    audio.src = t.audio;
    audio.load();
    try { sessionStorage.setItem("ambit_idx", i); sessionStorage.setItem("ambit_time", "0"); } catch (e) {}
    updateNow();
    if (autoplay) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    }
  }

  function togglePlay() {
    if (S.idx < 0) { playAll(false); return; }
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  }

  function playAll(shuf) {
    S.shuffle = !!shuf;
    syncShuffleBtn();
    S.queue = visible().map(function (t) { return TRACKS.indexOf(t); });
    if (!S.queue.length) return;
    if (S.shuffle) S.queue = shuffle(S.queue);
    S.qi = 0;
    setTrack(S.queue[0], true);
  }

  function next(auto) {
    if (!S.queue.length) { S.queue = TRACKS.map(function (_, k) { return k; }); S.qi = Math.max(0, S.idx); }
    if (auto && S.repeat === 2) { audio.currentTime = 0; audio.play(); return; }
    var n = S.qi + 1;
    if (n >= S.queue.length) {
      if (S.repeat === 1 || S.shuffle) { n = 0; }
      else { audio.pause(); audio.currentTime = 0; return; }
    }
    S.qi = n;
    setTrack(S.queue[n], true);
  }

  function prev() {
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    if (!S.queue.length) return;
    var n = S.qi - 1;
    if (n < 0) n = S.repeat === 1 || S.shuffle ? S.queue.length - 1 : 0;
    S.qi = n;
    setTrack(S.queue[n], true);
  }

  /* ── 화면 반영 ── */
  function updateNow() {
    var t = TRACKS[S.idx];
    if (!t) return;
    $("mini").hidden = false;
    $("miniArt").src = t.cover;
    $("miniTitle").textContent = t.title;
    $("miniSub").textContent = "Ambit · " + t.tag;
    $("bigArt").src = t.cover;
    $("lpLabel").style.backgroundImage = "url(" + t.cover + ")";
    $("npTitle").textContent = t.title;
    $("npSub").textContent = t.en && t.en !== t.title ? "Ambit · " + t.en : "Ambit";
    $("tCur").textContent = "0:00";
    $("tDur").textContent = fmt(t.dur);
    $("infoTitle").textContent = t.title;
    $("infoBlurb").textContent = t.blurb || "";
    $("infoTag").textContent = t.tag;
    $("infoBpm").textContent = t.bpm ? t.bpm + " BPM" : "—";
    $("infoDur").textContent = fmt(t.dur);
    $("infoDate").textContent = t.date ? t.date.replace(/-/g, ".") : "—";
    $("sheetBg").style.backgroundImage = "url(" + t.cover + ")";
    // 유튜브 링크(파일에 그대로 적힌 <a>) 한 곡만 보이게
    [].forEach.call($("ytList").querySelectorAll("[data-i]"), function (el) {
      el.classList.toggle("on", +el.dataset.i === S.idx);
    });
    syncLike();
    renderLyrics(t);
    for (var i = 0; i < rowEls.length; i++) {
      if (rowEls[i]) rowEls[i].classList.toggle("playing", i === S.idx);
    }
    syncPlayBtns();
    syncSeek(0);
  }

  function syncPlayBtns() {
    var on = !audio.paused;
    S.playing = on;
    $("btnPlay").innerHTML = on ? ICON_PAUSE : ICON_PLAY;
    $("miniPlay").innerHTML = on ? ICON_PAUSE_S : ICON_PLAY_S;
    sheet.classList.toggle("playing", on);
  }

  function syncLike() {
    var t = TRACKS[S.idx]; if (!t) return;
    $("sheetLike").classList.toggle("on", !!S.liked[t.id]);
    $("sheetLike").querySelector("path").setAttribute("fill", S.liked[t.id] ? "currentColor" : "none");
  }

  function toggleLike(id) {
    var t = TRACKS.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var v = !S.liked[id];
    S.liked[id] = v;
    try { localStorage.setItem("ambit_like_" + id, v ? "1" : "0"); } catch (e) {}
    [].forEach.call(listEl.querySelectorAll('[data-like="' + id + '"]'), function (b) {
      b.classList.toggle("on", v);
    });
    syncLike(); syncHeroLikes();
    if (S.chip === "like" && !v) applyFilter(); else syncChipCounts();
  }

  $("sheetLike").addEventListener("click", function () {
    if (S.idx >= 0) toggleLike(TRACKS[S.idx].id);
  });

  /* ── 시크바 ── */
  var seeking = false;
  function syncSeek(ratio) {
    var el = $("seek");
    if (!seeking) el.value = String(Math.round(ratio * 1000));
    el.style.setProperty("--p", (ratio * 100).toFixed(2) + "%");
  }
  $("seek").addEventListener("input", function (e) {
    seeking = true;
    var r = +e.target.value / 1000;
    e.target.style.setProperty("--p", (r * 100).toFixed(2) + "%");
    if (audio.duration) $("tCur").textContent = fmt(r * audio.duration);
  });
  $("seek").addEventListener("change", function (e) {
    seeking = false;
    if (audio.duration) audio.currentTime = (+e.target.value / 1000) * audio.duration;
  });

  /* ── 가사 ── */
  function renderLyrics(t) {
    var box = $("lyrBox"), html = "";
    S.lyrIdx = -1;
    if (!t.lyrics || !t.lyrics.length) {
      box.innerHTML = '<p class="none"><b>가사가 아직 없어요</b>이 곡은 가사가 정리되어 있지 않아요. 곡 정보 탭에서 곡 소개를 볼 수 있어요.</p>';
      return;
    }
    t.lyrics.forEach(function (l) {
      html += '<button data-t="' + l[0] + '">' + esc(l[1]) + (l[2] ? "<em>" + esc(l[2]) + "</em>" : "") + "</button>";
    });
    box.innerHTML = html;
    [].forEach.call(box.children, function (b) {
      b.addEventListener("click", function () {
        audio.currentTime = +b.dataset.t;
        if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
      });
    });
  }

  function syncLyrics(t) {
    if (S.view !== "lyrics" || !t.lyrics || !t.lyrics.length) return;
    var cur = -1, i;
    for (i = 0; i < t.lyrics.length; i++) if (t.lyrics[i][0] <= audio.currentTime + 0.15) cur = i;
    if (cur === S.lyrIdx) return;
    S.lyrIdx = cur;
    var kids = $("lyrBox").children;
    for (i = 0; i < kids.length; i++) {
      kids[i].classList.toggle("on", i === cur);
      kids[i].classList.toggle("next", i === cur + 1);
    }
    if (cur >= 0 && Date.now() - S.lyrUser > 3500 && kids[cur]) {
      kids[cur].scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }
  $("sheetBody").addEventListener("touchstart", function () { S.lyrUser = Date.now(); }, { passive: true });
  $("sheetBody").addEventListener("wheel", function () { S.lyrUser = Date.now(); }, { passive: true });

  /* ── 시트 ── */
  function openSheet() {
    if (S.idx < 0) return;
    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    showView(S.view || "player");
  }
  function closeSheet() {
    sheet.classList.remove("open");
    sheet.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
  }
  function showView(v) {
    S.view = v;
    $("viewArt").hidden = v !== "player";
    $("viewLyrics").hidden = v !== "lyrics";
    $("viewInfo").hidden = v !== "info";
    sheet.classList.toggle("lyrics", v === "lyrics");
    [].forEach.call(document.querySelectorAll(".tab"), function (b) {
      b.classList.toggle("on", b.dataset.view === v);
    });
    if (v === "lyrics" && S.idx >= 0) {
      var t = TRACKS[S.idx];
      if (!t.lyrics || !t.lyrics.length) return;
      S.lyrIdx = -1;
      syncLyrics(t);
    }
  }
  $("tabPlayer").addEventListener("click", function () { showView("player"); });
  $("tabLyrics").addEventListener("click", function () { showView("lyrics"); });
  $("tabInfo").addEventListener("click", function () { showView("info"); });
  $("npYt").addEventListener("click", function () { showView("info"); });

  $("miniOpen").addEventListener("click", function (e) {
    if (e.target.closest("button")) return;
    openSheet();
  });
  $("sheetClose").addEventListener("click", closeSheet);

  // 아래로 쓸어 닫기
  var ty = null;
  $("sheetHead").addEventListener("touchstart", function (e) {
    ty = e.touches[0].clientY;
  }, { passive: true });
  $("sheetHead").addEventListener("touchmove", function (e) {
    if (ty === null) return;
    var dy = e.touches[0].clientY - ty;
    if (dy > 0) sheet.style.transform = "translateY(" + dy + "px)";
  }, { passive: true });
  $("sheetHead").addEventListener("touchend", function (e) {
    var dy = (e.changedTouches[0].clientY - (ty || 0));
    sheet.style.transform = "";
    ty = null;
    if (dy > 80) closeSheet();
  });

  /* ── 컨트롤 ── */
  $("btnPlay").addEventListener("click", togglePlay);
  $("miniPlay").addEventListener("click", function (e) { e.stopPropagation(); togglePlay(); });
  $("btnNext").addEventListener("click", function () { next(false); });
  $("miniNext").addEventListener("click", function (e) { e.stopPropagation(); next(false); });
  $("btnPrev").addEventListener("click", prev);
  $("playAll").addEventListener("click", function () { playAll(false); });
  $("shuffleAll").addEventListener("click", function () { playAll(true); });

  function syncShuffleBtn() {
    var b = $("btnShuffle");
    b.classList.toggle("off", !S.shuffle);
    b.classList.toggle("act", S.shuffle);
  }
  $("btnShuffle").addEventListener("click", function () {
    S.shuffle = !S.shuffle;
    if (S.shuffle && S.idx >= 0) {
      var rest = visible().map(function (t) { return TRACKS.indexOf(t); }).filter(function (i) { return i !== S.idx; });
      S.queue = [S.idx].concat(shuffle(rest));
      S.qi = 0;
    }
    syncShuffleBtn();
  });
  $("btnRepeat").addEventListener("click", function () {
    S.repeat = (S.repeat + 1) % 3;
    var b = $("btnRepeat");
    b.classList.toggle("rep1", S.repeat === 2);
    b.classList.toggle("act", S.repeat > 0);
    b.classList.toggle("off", S.repeat === 0);
  });
  syncShuffleBtn();

  /* ── 오디오 이벤트 ── */
  audio.addEventListener("play", syncPlayBtns);
  audio.addEventListener("pause", function () {
    syncPlayBtns();
    try { sessionStorage.setItem("ambit_time", String(audio.currentTime || 0)); } catch (e) {}
  });
  audio.addEventListener("timeupdate", function () {
    var d = audio.duration || (TRACKS[S.idx] && TRACKS[S.idx].dur) || 0;
    var r = d ? audio.currentTime / d : 0;
    syncSeek(Math.min(1, r));
    $("miniBar").style.width = (Math.min(1, r) * 100) + "%";
    $("tCur").textContent = fmt(audio.currentTime);
    if (S.idx >= 0) syncLyrics(TRACKS[S.idx]);
  });
  audio.addEventListener("loadedmetadata", function () {
    if (audio.duration) $("tDur").textContent = fmt(audio.duration);
  });
  audio.addEventListener("ended", function () { next(true); });
  audio.addEventListener("error", function () {
    if (S.idx >= 0) $("miniSub").textContent = "이 곡을 불러오지 못했어요";
  });

  /* ── 검색 ── */
  var timer = null;
  $("q").addEventListener("input", function (e) {
    S.q = e.target.value;
    $("qClear").classList.toggle("show", !!S.q);
    clearTimeout(timer);
    timer = setTimeout(applyFilter, 90);
  });
  $("qClear").addEventListener("click", function () {
    S.q = ""; $("q").value = ""; $("qClear").classList.remove("show"); applyFilter();
  });

  /* ── 세션 복원(기기별 상태) ── */
  try {
    var si = parseInt(sessionStorage.getItem("ambit_idx"), 10);
    var st = parseFloat(sessionStorage.getItem("ambit_time"));
    if (!isNaN(si) && si >= 0 && si < TRACKS.length) {
      setTrack(si, false);
      if (!isNaN(st) && st > 0.5) {
        audio.addEventListener("loadedmetadata", function once() {
          audio.removeEventListener("loadedmetadata", once);
          try { audio.currentTime = Math.min(st, (TRACKS[si].dur || st) - 1); } catch (e) {}
        });
      }
    }
  } catch (e) {}

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheet.classList.contains("open")) closeSheet();
  });

  buildRows();
  applyFilter();
})();
