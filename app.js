const MAX_SELECT = 2;

const WORRIES = [
  "習慣・継続",
  "考え方・マインド",
  "人間関係・伝え方",
  "お金・稼ぐ",
  "集客・マーケティング",
  "売れる文章・セールス",
  "営業・商談",
  "チーム・部下育成",
  "自分を知る・コーチング"
];

const FIELDS = [
  "自己啓発",
  "ウェブマーケティング",
  "マーケティング",
  "セールス",
  "コーチング"
];

const state = {
  books: [],
  selected: [],          // 選んだ本のid（選んだ順）
  worries: new Set(),    // 悩みチップ（複数選択はOR）
  field: "",             // 分野チップ（"" = すべて）
  query: ""              // 検索語
};

const els = {
  grid: document.getElementById("grid"),
  empty: document.getElementById("empty"),
  error: document.getElementById("error"),
  resultCount: document.getElementById("result-count"),
  worryChips: document.getElementById("worry-chips"),
  fieldChips: document.getElementById("field-chips"),
  search: document.getElementById("search"),
  count: document.getElementById("count"),
  max: document.getElementById("max"),
  selectTitles: document.getElementById("select-titles"),
  makeBtn: document.getElementById("make-btn"),
  outputPanel: document.getElementById("output-panel"),
  outputText: document.getElementById("output-text"),
  copyBtn: document.getElementById("copy-btn"),
  closeOutput: document.getElementById("close-output"),
  toast: document.getElementById("toast")
};

let toastTimer = null;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    els.toast.classList.remove("is-show");
  }, 2800);
}

function findBook(id) {
  return state.books.find(function (b) { return b.id === id; });
}

/* ---------- チップ ---------- */
function makeChip(label, pressed, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chip";
  btn.textContent = label;
  btn.setAttribute("aria-pressed", pressed ? "true" : "false");
  btn.addEventListener("click", onClick);
  return btn;
}

function renderChips() {
  els.worryChips.textContent = "";
  WORRIES.forEach(function (w) {
    els.worryChips.appendChild(
      makeChip(w, state.worries.has(w), function () {
        if (state.worries.has(w)) {
          state.worries.delete(w);
        } else {
          state.worries.add(w);
        }
        renderChips();
        renderGrid();
      })
    );
  });

  els.fieldChips.textContent = "";
  els.fieldChips.appendChild(
    makeChip("すべて", state.field === "", function () {
      state.field = "";
      renderChips();
      renderGrid();
    })
  );
  FIELDS.forEach(function (f) {
    els.fieldChips.appendChild(
      makeChip(f, state.field === f, function () {
        state.field = (state.field === f) ? "" : f;
        renderChips();
        renderGrid();
      })
    );
  });
}

/* ---------- 絞り込み ---------- */
function getFiltered() {
  const q = state.query.trim().toLowerCase();
  return state.books.filter(function (b) {
    if (state.field && b.field !== state.field) {
      return false;
    }
    if (state.worries.size > 0) {
      const list = Array.isArray(b.worries) ? b.worries : [];
      const hit = list.some(function (w) { return state.worries.has(w); });
      if (!hit) {
        return false;
      }
    }
    if (q) {
      const text = ((b.title || "") + " " + (b.author || "")).toLowerCase();
      if (text.indexOf(q) === -1) {
        return false;
      }
    }
    return true;
  });
}

/* ---------- カード ---------- */
function makeFallbackCover(title) {
  const div = document.createElement("div");
  div.className = "cover-fallback";
  div.textContent = title;
  return div;
}

function makeCover(book) {
  const wrap = document.createElement("div");
  wrap.className = "cover-wrap";

  if (book.cover_url) {
    const img = document.createElement("img");
    img.className = "cover";
    img.alt = book.title + "の表紙";
    img.loading = "lazy";
    img.onerror = function () {
      img.onerror = null;
      wrap.replaceChild(makeFallbackCover(book.title), img);
    };
    img.src = book.cover_url;
    wrap.appendChild(img);
  } else {
    wrap.appendChild(makeFallbackCover(book.title));
  }

  if (state.selected.indexOf(book.id) !== -1) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "✓ 選択中";
    wrap.appendChild(badge);
  }
    wrap.style.cursor = "pointer";
  wrap.addEventListener("click", function () {
    openDetail(book.id);
  });
  return wrap;
}

function makeCard(book) {
  const isSelected = state.selected.indexOf(book.id) !== -1;

  const card = document.createElement("article");
  card.className = "card" + (isSelected ? " is-selected" : "");

  card.appendChild(makeCover(book));

  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = book.title;
  card.appendChild(title);

  const author = document.createElement("p");
  author.className = "card-author";
  author.textContent = book.author || "";
  card.appendChild(author);
    if (book.summary) {
    const summary = document.createElement("p");
    summary.className = "book-summary";
    summary.textContent = book.summary;
    card.appendChild(summary);
  }

  const detailBtn = document.createElement("button");
  detailBtn.type = "button";
  detailBtn.className = "detail-btn";
  detailBtn.textContent = "内容を見る";
  detailBtn.addEventListener("click", function () {
    openDetail(book.id);
  });
  card.appendChild(detailBtn);

  const tags = document.createElement("div");
  tags.className = "tags";
  if (book.field) {
    const f = document.createElement("span");
    f.className = "tag tag-field";
    f.textContent = book.field;
    tags.appendChild(f);
  }
  (Array.isArray(book.worries) ? book.worries : []).forEach(function (w) {
    const t = document.createElement("span");
    t.className = "tag";
    t.textContent = w;
    tags.appendChild(t);
  });
  card.appendChild(tags);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn";
  btn.textContent = isSelected ? "選択を外す" : "選ぶ";
  btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
  btn.addEventListener("click", function () {
    toggleSelect(book.id);
  });
  card.appendChild(btn);

  return card;
}

function renderGrid() {
  const list = getFiltered();
  els.grid.textContent = "";
  list.forEach(function (b) {
    els.grid.appendChild(makeCard(b));
  });
  els.empty.hidden = list.length !== 0;
  els.resultCount.textContent = list.length > 0 ? list.length + "冊が見つかりました" : "";
}

/* ---------- 選択 ---------- */
function toggleSelect(id) {
  const idx = state.selected.indexOf(id);
  if (idx !== -1) {
    state.selected.splice(idx, 1);
  } else {
    if (state.selected.length >= MAX_SELECT) {
      showToast("選べるのは" + MAX_SELECT + "冊までです。1冊外してください");
      return;
    }
    state.selected.push(id);
  }
  renderGrid();
  renderBar();
  // 選択が変わったら古い文面は閉じる
  if (!els.outputPanel.hidden) {
    els.outputPanel.hidden = true;
  }
}

function renderBar() {
  const n = state.selected.length;
  els.count.textContent = String(n);
  els.max.textContent = String(MAX_SELECT);
  els.makeBtn.disabled = n === 0;
  if (n === 0) {
    els.selectTitles.textContent = "まだ選んでいません";
  } else {
    els.selectTitles.textContent = state.selected.map(function (id) {
      const b = findBook(id);
      return b ? "『" + b.title + "』" : "";
    }).join(" ");
  }
}

/* ---------- 文面生成 ---------- */
const CIRCLED = ["①", "②", "③", "④", "⑤"];

function buildMessage() {
  const books = state.selected.map(findBook).filter(Boolean);
  if (books.length === 0) {
    return "";
  }
  const lines = [];
  lines.push("こんにちは！読みたい本を選びました。");
  lines.push("");
  books.forEach(function (b, i) {
    lines.push(CIRCLED[i] + "『" + b.title + "』（" + b.author + "）");
  });
  lines.push("");
  lines.push(books.length === 1 ? "この1冊が欲しいです。" : "この" + books.length + "冊が欲しいです。");
  lines.push("よろしくお願いします！");
  return lines.join("\n");
}

function makeMessage() {
  const text = buildMessage();
  if (!text) {
    return;
  }
  els.outputText.value = text;
  els.outputPanel.hidden = false;
  els.outputText.focus();
  els.outputText.select();
}

/* ---------- コピー ---------- */
function selectTextarea() {
  els.outputText.focus();
  els.outputText.select();
  els.outputText.setSelectionRange(0, els.outputText.value.length);
}

function fallbackCopy() {
  selectTextarea();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {
    ok = false;
  }
  if (ok) {
    showToast("コピーしました。LINEに貼って送ってください");
  } else {
    showToast("文面を選択しました。長押ししてコピーしてください");
  }
}

function copyMessage() {
  const text = els.outputText.value;
  if (!text) {
    return;
  }
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(function () {
      showToast("コピーしました。LINEに貼って送ってください");
    }).catch(function () {
      fallbackCopy();
    });
  } else {
    fallbackCopy();
  }
}

/* ---------- 初期化 ---------- */
function init() {
  els.max.textContent = String(MAX_SELECT);
  renderChips();
  renderBar();

  els.search.addEventListener("input", function () {
    state.query = els.search.value;
    renderGrid();
  });
  els.makeBtn.addEventListener("click", makeMessage);
  els.copyBtn.addEventListener("click", copyMessage);
  els.closeOutput.addEventListener("click", function () {
    els.outputPanel.hidden = true;
  });
  els.outputText.addEventListener("focus", selectTextarea);

  fetch("books.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      return res.json();
    })
    .then(function (data) {
      state.books = Array.isArray(data) ? data : [];
      renderGrid();
    })
    .catch(function () {
      els.error.hidden = false;
      els.resultCount.textContent = "";
    });
}
/* ---------- 詳細モーダル ---------- */
const detailEls = {
  modal: document.getElementById("detail-modal"),
  cover: document.getElementById("detail-cover"),
  title: document.getElementById("detail-title"),
  author: document.getElementById("detail-author"),
  summary: document.getElementById("detail-summary"),
  forLabel: document.getElementById("detail-for-label"),
  forWho: document.getElementById("detail-for"),
  select: document.getElementById("detail-select"),
  close: document.getElementById("detail-close")
};

let detailBookId = null;

function updateDetailSelectButton() {
  const isSelected = state.selected.indexOf(detailBookId) !== -1;
  detailEls.select.textContent = isSelected ? "選択を外す" : "この本を選ぶ";
}

function openDetail(id) {
  const book = findBook(id);
  if (!book) {
    return;
  }
  detailBookId = id;

  if (book.cover_url) {
    detailEls.cover.src = book.cover_url;
    detailEls.cover.alt = book.title + "の表紙";
    detailEls.cover.hidden = false;
    detailEls.cover.onerror = function () {
      detailEls.cover.hidden = true;
    };
  } else {
    detailEls.cover.hidden = true;
  }

  detailEls.title.textContent = book.title;
  detailEls.author.textContent = book.author || "";
  detailEls.summary.textContent = book.summary || book.intro || "";
  detailEls.forWho.textContent = book.for_who || "";
  detailEls.forLabel.hidden = !book.for_who;
  detailEls.forWho.hidden = !book.for_who;

  updateDetailSelectButton();
  detailEls.modal.hidden = false;
}

function closeDetail() {
  detailEls.modal.hidden = true;
  detailBookId = null;
}

detailEls.close.addEventListener("click", closeDetail);

detailEls.modal.addEventListener("click", function (e) {
  if (e.target === detailEls.modal) {
    closeDetail();
  }
});

detailEls.select.addEventListener("click", function () {
  const before = state.selected.length;
  const wasSelected = state.selected.indexOf(detailBookId) !== -1;
  toggleSelect(detailBookId);
  const changed = state.selected.length !== before || wasSelected !== (state.selected.indexOf(detailBookId) !== -1);
  if (changed) {
    closeDetail();
  }
  // 上限で選べなかったときはモーダルを開いたままにして、トーストを見せる
});
init();
