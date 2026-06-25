(() => {
  "use strict";

  const root = document.getElementById("app");
  const activities = window.SOURCE_ACTIVITIES || [];
  const meta = window.SOURCE_METADATA || {};
  const components = window.SOURCE_COMPONENTS || [];
  const STORAGE_KEY = meta.storageKey || "madrasati-source-faithful-v1";

  const fresh = () => ({
    version: 1,
    view: "home",
    started: false,
    submitted: false,
    current: 0,
    student: { name: "", school: "" },
    answers: {},
    matches: {},
    orders: {},
    selectedLeft: "",
    activeInput: "",
    theme: "light"
  });

  let state = load();

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && saved.version === 1) {
        return { ...fresh(), ...saved, student: { ...fresh().student, ...(saved.student || {}) } };
      }
    } catch (_) {}
    return fresh();
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function resetAttempt() {
    const theme = state.theme;
    state = fresh();
    state.theme = theme;
    save();
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function normal(value) {
    return String(value ?? "")
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/[–—]/g, "-")
      .replace(/[.,!?;:]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function possibleAnswers(item) {
    return [item.answer, ...(item.accepted || [])].map(normal);
  }

  function activityComponents(activity) {
    return activity.type === "matching" ? activity.left : activity.items;
  }

  function countAnswered() {
    return activities.reduce((total, activity) => {
      if (activity.type === "matching") return total + Object.keys(state.matches[activity.id] || {}).length;
      if (activity.type === "ordering") return total + activity.items.filter((item) => (state.orders[item.id] || []).length).length;
      return total + activity.items.filter((item) => normal(state.answers[item.id])).length;
    }, 0);
  }

  function isComplete(activity) {
    if (activity.type === "matching") return Object.keys(state.matches[activity.id] || {}).length === activity.left.length;
    if (activity.type === "ordering") return activity.items.every((item) => (state.orders[item.id] || []).length === item.tokens.length);
    return activity.items.every((item) => normal(state.answers[item.id]));
  }

  function isCorrect(activity, item) {
    if (activity.type === "matching") return (state.matches[activity.id] || {})[item.id] === item.answer;
    if (activity.type === "ordering") return possibleAnswers(item).includes(normal((state.orders[item.id] || []).join(" ")));
    return possibleAnswers(item).includes(normal(state.answers[item.id]));
  }

  function resultData() {
    let score = 0;
    const byActivity = activities.map((activity) => {
      const items = activityComponents(activity).map((item) => {
        const correct = isCorrect(activity, item);
        const earned = correct ? Number(item.maxMarks || 0) : 0;
        score += earned;
        return { item, correct, earned };
      });
      return { activity, items };
    });
    score = Number(score.toFixed(2));
    const total = Number((meta.totalMarks || 100).toFixed ? (meta.totalMarks || 100).toFixed(2) : 100);
    return { score, total, percentage: Number((score / total * 100).toFixed(2)), byActivity };
  }

  function markText(item) { return Number(item.maxMarks || 0).toFixed(2); }

  function logo(className = "") {
    return `<img src="./assets/images/madrasati-logo.png" class="${className}" alt="شعار منصة مدرسي">`;
  }

  function topbar() {
    return `
      <header class="topbar">
        <button type="button" class="brand" data-action="home" aria-label="العودة إلى الرئيسية">
          ${logo("top-logo")}
          <span class="brand-copy"><b>منصة مدرسي</b><small>Interactive English Practice</small></span>
        </button>
        <div class="top-actions">
          ${state.started && !state.submitted ? `<button class="top-action" type="button" data-action="home">الرئيسية</button>` : ""}
          <button class="theme-toggle" type="button" data-action="theme"><span>${state.theme === "dark" ? "☀" : "◐"}</span><span>${state.theme === "dark" ? "فاتح" : "داكن"}</span></button>
        </div>
      </header>`;
  }

  function renderHome() {
    root.innerHTML = `${topbar()}
      <main class="home-page">
        <section class="hero-panel">
          <div class="hero-copy">
            <span class="kicker" dir="ltr">${esc(meta.unit)} · ${esc(meta.lesson)}</span>
            <h1 class="hero-unit" dir="ltr">${esc(meta.unit)} · ${esc(meta.lesson)}</h1>
            <p>أكمل أنشطة الدرس بالترتيب نفسه، ثم راجع نتيجتك وإجاباتك.</p>
            <div class="hero-stats" dir="ltr">
              <div><span>Activities</span><strong>${activities.length}</strong></div>
              <div><span>Answers</span><strong>${components.length}</strong></div>
              <div><span>Total</span><strong>${Number(meta.totalMarks || 100).toFixed(2)}</strong></div>
            </div>
          </div>
          <div class="hero-logo-wrap">${logo("hero-logo")}</div>
        </section>
        <section class="start-card">
          <div class="section-title">
            <div>
              <span class="kicker">بدء التدريب</span>
              <h2>بيانات الطالب اختيارية</h2>
              <p>يمكنك البدء مباشرة بدون كتابة الاسم أو المدرسة.</p>
            </div>
            <span class="optional-badge">اختياري</span>
          </div>
          <div class="optional-fields">
            <label><span>اسم الطالب <em>(اختياري)</em></span><input id="student-name" data-student="name" type="text" autocomplete="name" value="${esc(state.student.name)}"></label>
            <label><span>اسم المدرسة <em>(اختياري)</em></span><input id="school-name" data-student="school" type="text" value="${esc(state.student.school)}"></label>
          </div>
          <div class="home-actions">
            ${state.started && !state.submitted ? `<button class="secondary-button" type="button" data-action="reset">بدء محاولة جديدة</button><button class="primary-button" type="button" data-action="continue">استئناف التدريب</button>` : `<button class="primary-button" type="button" data-action="start">ابدأ التدريب</button>`}
          </div>
        </section>
      </main>`;
  }

  function activityHeading(activity, index) {
    return `<div class="activity-head">
      <div class="activity-head-main"><span class="kicker" dir="ltr">${esc(activity.sourceLabel || "Activity")}</span><h1 dir="ltr">${esc(activity.title || activity.instruction)}</h1></div>
      <div class="activity-progress"><span>Activity</span><b>${index + 1} / ${activities.length}</b></div>
    </div>
    <div class="instruction-box" dir="ltr">${esc(activity.instruction)}${activity.arabicInstruction ? `<span class="arabic-instruction" dir="rtl">${esc(activity.arabicInstruction)}</span>` : ""}</div>`;
  }

  function wordBox(activity) {
    return `<section class="word-box"><h3>Word Box</h3><div class="word-list">${activity.wordBox.map((word) => `<button type="button" class="word-chip" data-action="word" data-word="${esc(word)}">${esc(word)}</button>`).join("")}</div></section>`;
  }

  function renderFill(activity) {
    return `${activity.wordBox ? wordBox(activity) : ""}<div class="question-list">${activity.items.map((item) => {
      const value = state.answers[item.id] || "";
      return `<article class="question-row"><span class="question-number">${item.number}</span><div class="question-body"><p class="question-prompt">${esc(item.before || item.prompt || "")}${item.before !== undefined ? `<input class="inline-input" data-answer="${esc(item.id)}" value="${esc(value)}" aria-label="Answer ${item.number}">${esc(item.after || "")}` : ""}</p>${item.prompt && item.before === undefined ? `<input class="answer-input" data-answer="${esc(item.id)}" value="${esc(value)}" aria-label="Answer ${item.number}">` : ""}${item.arabic ? `<p class="question-arabic">${esc(item.arabic)}</p>` : ""}</div></article>`;
    }).join("")}</div>`;
  }

  function renderWritten(activity) {
    return `<div class="question-list">${activity.items.map((item) => `<article class="question-row"><span class="question-number">${item.number}</span><div class="question-body"><p class="question-prompt">${esc(item.prompt)}</p>${item.arabic ? `<p class="question-arabic">${esc(item.arabic)}</p>` : ""}<textarea class="answer-textarea" data-answer="${esc(item.id)}" aria-label="Answer ${item.number}">${esc(state.answers[item.id] || "")}</textarea></div></article>`).join("")}</div>`;
  }

  function renderMC(activity) {
    return `<div class="question-list">${activity.items.map((item) => `<article class="question-row"><span class="question-number">${item.number}</span><div class="question-body"><p class="question-prompt">${esc(item.prompt)}</p>${item.arabic ? `<p class="question-arabic">${esc(item.arabic)}</p>` : ""}<div class="option-grid">${item.options.map((option) => `<button type="button" class="option-button ${state.answers[item.id] === option.key ? "is-selected" : ""}" data-action="choice" data-id="${esc(item.id)}" data-value="${esc(option.key)}"><span class="option-key">${esc(option.key)}</span><span>${esc(option.text)}</span></button>`).join("")}</div></div></article>`).join("")}</div>`;
  }

  function renderMatching(activity) {
    const matches = state.matches[activity.id] || {};
    const used = new Set(Object.values(matches));
    return `<div class="matching-info">Select an item in List A, then select its match in List B.</div><div class="matching-grid"><section class="match-col"><h3>List A</h3><div class="match-items">${activity.left.map((left) => `<button type="button" class="match-left ${state.selectedLeft === left.id ? "is-selected" : ""}" data-action="select-left" data-activity="${esc(activity.id)}" data-left="${esc(left.id)}"><span class="match-badge">${left.number}</span><span>${esc(left.text)}</span><span class="match-badge">${esc(matches[left.id] || "—")}</span></button>`).join("")}</div></section><section class="match-col"><h3>List B</h3><div class="match-items">${activity.right.map((right) => `<button type="button" class="match-right ${used.has(right.id) ? "is-used" : ""}" data-action="select-right" data-activity="${esc(activity.id)}" data-right="${esc(right.id)}"><span class="match-badge">${esc(right.id)}</span><span>${esc(right.text)}</span></button>`).join("")}</div></section></div>`;
  }

  function renderOrdering(activity) {
    return `<div class="order-list">${activity.items.map((item) => {
      const selected = state.orders[item.id] || [];
      return `<article class="question-row"><span class="question-number">${item.number}</span><div class="question-body"><p class="question-prompt">${esc(item.before || "")}</p><div class="order-answer">${selected.length ? selected.map((word) => `<span class="order-chip">${esc(word)}</span>`).join("") : `<span class="order-placeholder">رتّب الكلمات بالضغط عليها.</span>`}</div><div class="token-bank">${item.tokens.map((token) => `<button type="button" class="token-button" data-action="order-add" data-id="${esc(item.id)}" data-token="${esc(token)}" ${selected.includes(token) ? "disabled" : ""}>${esc(token)}</button>`).join("")}</div><div class="order-actions"><button type="button" class="small-button" data-action="order-clear" data-id="${esc(item.id)}">مسح الترتيب</button></div><p class="question-prompt" style="margin-top:8px">${esc(item.after || "")}</p></div></article>`;
    }).join("")}</div>`;
  }

  function renderMixed(activity) {
    return `<div class="question-list">${activity.items.map((item) => {
      const base = `<article class="question-row"><span class="question-number">${item.number}</span><div class="question-body"><p class="question-prompt">${esc(item.prompt || "")}</p>`;
      if (item.kind === "mc") return base + `<div class="option-grid">${item.options.map((option) => `<button type="button" class="option-button ${state.answers[item.id] === option.key ? "is-selected" : ""}" data-action="choice" data-id="${esc(item.id)}" data-value="${esc(option.key)}"><span class="option-key">${esc(option.key)}</span><span>${esc(option.text)}</span></button>`).join("")}</div></div></article>`;
      if (item.kind === "inline") return base + `<p class="question-prompt">${esc(item.before)}<input class="inline-input" data-answer="${esc(item.id)}" value="${esc(state.answers[item.id] || "")}">${esc(item.after)}</p></div></article>`;
      return base + `<textarea class="answer-textarea" data-answer="${esc(item.id)}" aria-label="Answer ${item.number}">${esc(state.answers[item.id] || "")}</textarea></div></article>`;
    }).join("")}</div>`;
  }

  function renderActivity(activity) {
    if (activity.type === "matching") return renderMatching(activity);
    if (activity.type === "mc") return renderMC(activity);
    if (activity.type === "written") return renderWritten(activity);
    if (activity.type === "ordering") return renderOrdering(activity);
    if (activity.type === "mixed") return renderMixed(activity);
    return renderFill(activity);
  }

  function renderExam() {
    const activity = activities[state.current];
    root.innerHTML = `${topbar()}<main class="exam-layout"><section class="activity-card">${activityHeading(activity, state.current)}<div class="activity-content">${renderActivity(activity)}</div><div class="exam-controls"><button type="button" class="secondary-button" data-action="previous" ${state.current === 0 ? "disabled" : ""}>السابق</button><button type="button" class="primary-button" data-action="${state.current === activities.length - 1 ? "review" : "next"}">${state.current === activities.length - 1 ? "مراجعة الإجابات" : "التالي"}</button></div></section><aside class="exam-sidebar"><section class="sidebar-card progress-card"><span>Progress</span><strong dir="ltr">${Math.round(countAnswered()/components.length*100)}%</strong><div class="progress-track"><span style="width:${Math.round(countAnswered()/components.length*100)}%"></span></div><small dir="ltr">${countAnswered()} / ${components.length} answers</small></section><section class="sidebar-card"><div class="navigator-title"><span>Activities</span><b>${activities.length}</b></div><div class="navigator-grid">${activities.map((x, idx) => `<button type="button" class="nav-number ${idx === state.current ? "is-active" : ""} ${isComplete(x) && idx !== state.current ? "is-complete" : ""}" data-action="go" data-index="${idx}">${idx+1}</button>`).join("")}</div></section><button class="outline-button" type="button" data-action="review">مراجعة الإجابات</button><button class="text-button" type="button" data-action="home">العودة للرئيسية</button></aside></main>`;
  }

  function renderReview() {
    root.innerHTML = `${topbar()}<main class="review-page"><section class="review-card"><div class="review-heading"><div><span class="kicker">مراجعة</span><h1>مراجعة الإجابات</h1></div><b class="review-total" dir="ltr">${countAnswered()} / ${components.length}</b></div><div class="review-list">${activities.map((activity, index) => `<div class="review-row"><div><span class="review-index">${index+1}</span><span><strong dir="ltr">${esc(activity.title || activity.instruction)}</strong><small>${isComplete(activity) ? "مكتمل" : "توجد إجابات غير مكتملة"}</small></span></div><div><span class="review-status ${isComplete(activity) ? "is-done" : ""}">${isComplete(activity) ? "مكتمل" : "غير مكتمل"}</span><button type="button" class="small-button" data-action="go" data-index="${index}">فتح</button></div></div>`).join("")}</div><div class="review-footer"><p class="review-note">يمكنك تسليم التدريب الآن حتى إن وُجدت إجابات فارغة.</p><div><button type="button" class="secondary-button" data-action="continue">عودة</button><button type="button" class="primary-button" data-action="submit">تسليم التدريب</button></div></div></section></main>`;
  }

  function chosenAnswer(activity, item) {
    if (activity.type === "matching") {
      const rightId = (state.matches[activity.id] || {})[item.id];
      const r = activity.right.find((x) => x.id === rightId);
      return r ? `${rightId} — ${r.text}` : "—";
    }
    if (activity.type === "ordering") return (state.orders[item.id] || []).join(" ") || "—";
    if (item.kind === "mc") {
      const key = state.answers[item.id];
      const option = (item.options || []).find((x) => x.key === key);
      return option ? `${option.key}. ${option.text}` : "—";
    }
    return state.answers[item.id] || "—";
  }

  function correctAnswer(activity, item) {
    if (activity.type === "matching") {
      const r = activity.right.find((x) => x.id === item.answer);
      return r ? `${item.answer} — ${r.text}` : item.answer;
    }
    if (item.kind === "mc") {
      const option = (item.options || []).find((x) => x.key === item.answer);
      return option ? `${option.key}. ${option.text}` : item.answer;
    }
    return item.answer;
  }

  function renderResults() {
    const result = resultData();
    root.innerHTML = `${topbar()}<main class="results-page"><section class="result-summary"><div><span class="kicker">النتيجة</span><h1>انتهى التدريب</h1><p>${state.student.name ? `الطالب: ${esc(state.student.name)}` : "راجِع التصحيح التفصيلي أدناه."}</p></div><div class="score-orb"><span>Score</span><strong>${result.score.toFixed(2)}</strong><small>/ ${result.total.toFixed(2)}</small></div></section><section class="metric-grid"><div><span>Correct</span><b>${result.byActivity.flatMap(x=>x.items).filter(x=>x.correct).length}</b></div><div><span>Answered</span><b>${countAnswered()} / ${components.length}</b></div><div><span>Percentage</span><b>${result.percentage.toFixed(2)}%</b></div></section><section class="results-detail"><span class="kicker">التصحيح</span><h2>تفصيل الإجابات</h2>${result.byActivity.map(({activity, items}, idx) => `<section class="result-activity"><header><div><span class="result-index">${idx+1}</span><strong dir="ltr">${esc(activity.title || activity.instruction)}</strong></div><span dir="ltr">${items.reduce((s,x)=>s+x.earned,0).toFixed(2)} / ${items.reduce((s,x)=>s+Number(x.item.maxMarks||0),0).toFixed(2)}</span></header><div class="result-items">${items.map(({item, correct, earned}) => `<div class="result-item ${correct ? "is-correct" : "is-wrong"}"><span class="result-status">${correct ? "صحيحة" : "غير صحيحة"}</span><div class="result-detail"><span>إجابتك</span><b>${esc(chosenAnswer(activity,item))}</b></div><div class="result-detail"><span>الإجابة الصحيحة</span><b>${esc(correctAnswer(activity,item))}</b></div><span class="result-mark" dir="ltr">${earned.toFixed(2)} / ${markText(item)}</span></div>`).join("")}</div></section>`).join("")}<div class="result-actions"><button type="button" class="secondary-button" data-action="reset">محاولة جديدة</button><button type="button" class="primary-button" data-action="home">الرئيسية</button></div></section></main>`;
  }

  function route() {
    document.documentElement.dataset.theme = state.theme;
    if (state.view === "exam") return renderExam();
    if (state.view === "review") return renderReview();
    if (state.view === "results") return renderResults();
    renderHome();
  }

  function updateAnswer(target) {
    state.answers[target.dataset.answer] = target.value;
    state.activeInput = target.dataset.answer;
    save();
  }

  document.addEventListener("input", (event) => {
    const t = event.target;
    if (t.matches("[data-answer]")) updateAnswer(t);
    if (t.matches("[data-student]")) { state.student[t.dataset.student] = t.value; save(); }
  });

  document.addEventListener("focusin", (event) => {
    const t = event.target;
    if (t.matches("[data-answer]")) { state.activeInput = t.dataset.answer; save(); }
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "home") { state.view = "home"; save(); route(); }
    if (action === "theme") { state.theme = state.theme === "dark" ? "light" : "dark"; save(); route(); }
    if (action === "start") { state.started = true; state.submitted = false; state.view = "exam"; save(); route(); }
    if (action === "continue") { state.started = true; state.view = "exam"; save(); route(); }
    if (action === "reset") { resetAttempt(); route(); }
    if (action === "previous" && state.current > 0) { state.current -= 1; save(); route(); }
    if (action === "next" && state.current < activities.length - 1) { state.current += 1; save(); route(); }
    if (action === "go") { state.current = Number(button.dataset.index); state.view = "exam"; save(); route(); }
    if (action === "review") { state.view = "review"; save(); route(); }
    if (action === "submit") { state.submitted = true; state.view = "results"; save(); route(); }
    if (action === "choice") { state.answers[button.dataset.id] = button.dataset.value; save(); route(); }
    if (action === "word") { const target = document.querySelector(`[data-answer="${CSS.escape(state.activeInput)}"]`); if (target) { target.value = button.dataset.word; state.answers[state.activeInput] = button.dataset.word; save(); route(); } }
    if (action === "select-left") { state.selectedLeft = button.dataset.left; save(); route(); }
    if (action === "select-right") { const activity = activities.find((x) => x.id === button.dataset.activity); if (activity && state.selectedLeft) { const map = state.matches[activity.id] || {}; Object.keys(map).forEach((key) => { if (map[key] === button.dataset.right) delete map[key]; }); map[state.selectedLeft] = button.dataset.right; state.matches[activity.id] = map; state.selectedLeft = ""; save(); route(); } }
    if (action === "order-add") { const list = state.orders[button.dataset.id] || []; if (!list.includes(button.dataset.token)) { list.push(button.dataset.token); state.orders[button.dataset.id] = list; save(); route(); } }
    if (action === "order-clear") { state.orders[button.dataset.id] = []; save(); route(); }
  });

  route();
})();
