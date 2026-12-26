// Money Diary: draws the Home, Dashboard and Calendar notes.
// Reads Expenses.md and Income.md, and writes to them only when you press a button.
const base = input.base ? input.base + "/" : "";
const files = { expenses: base + "Expenses.md", income: base + "Income.md" };

const CATEGORIES = ["Food", "Groceries", "Travel", "Home", "Bills", "Shopping", "Fun", "Health", "Gifts", "Other"];
const PAYMENTS = ["UPI", "Card", "Cash", "Net banking"];
const PIE = ["#4C5C2D", "#D96868", "#6A7E3F", "#F0A8A8", "#9BAE72", "#A94444", "#C9D6AC", "#F3D3D3", "#2F3A1B", "#E88B8B"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad = n => String(n).padStart(2, "0");
const isoOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const ym = (y, m) => y + "-" + pad(m + 1);
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const money = n => (n < 0 ? "-" : "") + "₹" + Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const short = n => !n ? "" : n >= 1000 ? "₹" + Math.round(n / 100) / 10 + "k" : "₹" + Math.round(n);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sum = list => Math.round(list.reduce((total, e) => total + e.amount, 0) * 100) / 100;

const root = dv.container.appendChild(document.createElement("div"));
root.className = "mdy";

// ---------- reading ----------
const listLines = text => String(text || "").replace(/```[\s\S]*?```/g, "").split("\n").filter(l => /^\s*[-*+] /.test(l));
const field = (line, key) => {
  const found = line.match(new RegExp("\\[" + key + "::\\s*([^\\]]*)\\]", "i"));
  return found ? found[1].trim() : "";
};
const number = text => Number(String(text).replace(/[₹,\s]/g, ""));
const cleanDate = text => {
  const d = String(text).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  return d ? d[1] + "-" + pad(d[2]) + "-" + pad(d[3]) : "";
};

const entries = [];
let unread = 0;
listLines(await dv.io.load(files.expenses)).forEach(line => {
  if (!/\[amount::/i.test(line)) return;
  const entry = {
    date: cleanDate(field(line, "date")),
    item: field(line, "item"),
    amount: number(field(line, "amount")),
    category: field(line, "category") || "Other",
    paid: field(line, "paid")
  };
  if (entry.date && entry.amount > 0) entries.push(entry); else unread++;
});

const income = {};
listLines(await dv.io.load(files.income)).forEach(line => {
  const month = field(line, "month").match(/^(\d{4})-(\d{1,2})/);
  const value = number(field(line, "income"));
  if (month && value > 0) income[month[1] + "-" + pad(month[2])] = value;
});

// ---------- state (kept while Obsidian is open) ----------
const now = new Date();
const today = isoOf(now);
const store = (window.moneyDiary = window.moneyDiary || {});
const state = (store[base + input.view] = store[base + input.view] || { period: "Month", chart: "Bar", draft: {} });
if (!state.moved) { state.y = now.getFullYear(); state.m = now.getMonth(); state.day = today; }

const inMonth = (y, m) => entries.filter(e => e.date.startsWith(ym(y, m)));
const incomeOf = (y, m) => income[ym(y, m)] || 0;
const onDay = date => entries.filter(e => e.date === date);
const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
const week = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i));
const weekDates = week.map(isoOf);

// ---------- pieces ----------
const card = (title, aside, body) => `<div class="mdy-card"><div class="mdy-head"><b>${title}</b>${aside || ""}</div>${body}</div>`;
const tile = (label, value, cls) => `<div class="mdy-card mdy-tile ${cls || ""}"><small>${label}</small><b>${value}</b></div>`;
const tabs = (act, options, current) => `<span class="mdy-tabs">${options.map(o =>
  `<button class="mdy-btn ${o === current ? "mdy-on" : ""}" data-act="${act}" data-v="${o}">${o}</button>`).join("")}</span>`;
const empty = text => `<div class="mdy-empty">${text}</div>`;

function leftTile(y, m) {
  const earned = incomeOf(y, m), left = earned - sum(inMonth(y, m));
  if (!earned) return tile("Left", "Add income");
  return left < 0 ? tile("Over your income by", money(-left), "mdy-bad") : tile("Left", money(left));
}

function monthNav() {
  return `<div class="mdy-nav"><button class="mdy-btn" data-act="prev">Prev</button><b>${MONTHS[state.m]} ${state.y}</b>
    <button class="mdy-btn" data-act="next">Next</button>${state.moved ? '<button class="mdy-btn" data-act="now">This month</button>' : ""}</div>`;
}

function tiles(full) {
  const y = state.y, m = state.m, earned = incomeOf(y, m);
  const list = [
    tile("Spent today", money(sum(onDay(today)))),
    full ? tile("This week", money(sum(entries.filter(e => weekDates.includes(e.date))))) : "",
    tile("Spent in " + MONTHS[m], money(sum(inMonth(y, m))), "mdy-main"),
    full ? tile("Spent in " + y, money(sum(entries.filter(e => e.date.startsWith(y + "-"))))) : "",
    tile("Income", earned ? money(earned) : "Not added"),
    leftTile(y, m),
    tile("Daily limit", earned ? money(Math.round(earned / daysIn(y, m))) : "—")
  ];
  return `<div class="mdy-tiles">${list.join("")}</div>`;
}

function hbars(points) {
  const top = Math.max(1, ...points.map(p => p.value));
  return `<div class="mdy-bars">${points.map(p => `<div class="mdy-bar"><span>${esc(p.label)}</span>
    <span class="mdy-track"><i class="${p.hot ? "mdy-hot" : ""}" style="width:${(p.value / top) * 100}%"></i></span>
    <span class="mdy-val">${p.value ? money(p.value) : ""}</span></div>`).join("")}</div>`;
}

function line(points) {
  const top = Math.max(1, ...points.map(p => p.value)), n = points.length;
  const x = i => ((i + 0.5) / n) * 100, y = v => 96 - (v / top) * 92;
  const every = n > 14 ? 5 : 1;
  return `<div class="mdy-peak">Highest ${money(Math.max(0, ...points.map(p => p.value)))}</div>
    <div class="mdy-line">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${points.map((p, i) => x(i) + "," + y(p.value)).join(" ")}"/></svg>
      ${points.map((p, i) => `<i class="${p.hot ? "mdy-hot" : ""}" style="left:${x(i)}%;top:${y(p.value)}%" title="${esc(p.label)}: ${money(p.value)}"></i>`).join("")}
    </div>
    <div class="mdy-axis">${points.map((p, i) => i % every === 0 ? `<span style="left:${x(i)}%">${esc(p.axis || p.label)}</span>` : "").join("")}</div>`;
}

const byCategory = list => [...new Set(list.map(e => e.category))]
  .map(name => ({ label: name, value: sum(list.filter(e => e.category === name)) }))
  .sort((a, b) => b.value - a.value);

function pie(list) {
  const parts = byCategory(list), total = sum(list);
  if (!total) return empty("Nothing spent in this period yet.");
  const colour = name => PIE[CATEGORIES.indexOf(name) >= 0 ? CATEGORIES.indexOf(name) : PIE.length - 1];
  let from = 0;
  const slices = parts.map(p => {
    const to = from + (p.value / total) * 100;
    const slice = `${colour(p.label)} ${from}% ${to}%`;
    from = to;
    return slice;
  });
  return `<div class="mdy-pie"><div class="mdy-circle" style="background:conic-gradient(${slices.join(",")})"></div>
    <div>${parts.map(p => `<div class="mdy-key"><i style="background:${colour(p.label)}"></i>${esc(p.label)}
      <span>${money(p.value)} · ${Math.round((p.value / total) * 100)}%</span></div>`).join("")}</div></div>`;
}

function spending() {
  const y = state.y, m = state.m;
  let points, list;
  if (state.period === "Week") {
    points = week.map((d, i) => ({ label: WEEKDAYS[i] + " " + d.getDate(), axis: WEEKDAYS[i], value: sum(onDay(weekDates[i])), hot: weekDates[i] === today }));
    list = entries.filter(e => weekDates.includes(e.date));
  } else if (state.period === "Year") {
    points = MONTHS.map((name, i) => ({ label: name.slice(0, 3), value: sum(inMonth(y, i)), hot: ym(y, i) === today.slice(0, 7) }));
    list = entries.filter(e => e.date.startsWith(y + "-"));
  } else {
    points = Array.from({ length: daysIn(y, m) }, (_, i) => {
      const date = ym(y, m) + "-" + pad(i + 1);
      return { label: String(i + 1), value: sum(onDay(date)), hot: date === today };
    });
    list = inMonth(y, m);
  }
  const body = state.chart === "Pie" ? pie(list) : state.chart === "Line" ? line(points) : hbars(points);
  const title = state.period === "Week" ? "This week" : state.period === "Year" ? String(y) : MONTHS[m];
  return card("Spending: " + title,
    tabs("period", ["Week", "Month", "Year"], state.period) + tabs("chart", ["Bar", "Line", "Pie"], state.chart), body);
}

const rows = list => list.length ? list.map(e => `<div class="mdy-row"><span><b>${esc(e.item || e.category)}</b>
  <small>${Number(e.date.slice(8))} ${MONTHS[Number(e.date.slice(5, 7)) - 1].slice(0, 3)} · ${esc(e.category)}${e.paid ? " · " + esc(e.paid) : ""}</small></span>
  <b>${money(e.amount)}</b></div>`).join("") : empty("No expenses yet.");

function forms() {
  const d = state.draft;
  const options = (list, chosen) => list.map(o => `<option ${o === chosen ? "selected" : ""}>${o}</option>`).join("");
  const input = (name, type, hint, value) =>
    `<input class="mdy-input" data-d="${name}" type="${type}" placeholder="${hint}" aria-label="${hint}" value="${esc(value)}" ${type === "number" ? 'inputmode="decimal" min="0" step="any"' : ""}>`;
  return card("Add an expense", "", `<div class="mdy-form">
      ${input("amount", "number", "Amount in ₹", d.amount || "")}
      ${input("item", "text", "What did you buy?", d.item || "")}
      <select class="mdy-input" data-d="category" aria-label="Category">${options(CATEGORIES, d.category || "Food")}</select>
      <select class="mdy-input" data-d="paid" aria-label="Paid with">${options(PAYMENTS, d.paid || "UPI")}</select>
      ${input("date", "date", "Date", d.date || today)}
      <button class="mdy-btn mdy-primary" data-act="add">Add expense</button>
    </div>
    <div class="mdy-form mdy-income">
      ${input("income", "number", "Income for " + MONTHS[state.m] + " " + state.y, d.income || "")}
      <button class="mdy-btn" data-act="income">Save income</button>
    </div>
    <div class="mdy-msg">${esc(state.message || "")}</div>`);
}

function calendar() {
  const y = state.y, m = state.m, last = daysIn(y, m), limit = incomeOf(y, m) / last;
  let cells = WEEKDAYS.map(d => `<div class="mdy-wd">${d}</div>`).join("") + "<div></div>".repeat(new Date(y, m, 1).getDay());
  for (let d = 1; d <= last; d++) {
    const date = ym(y, m) + "-" + pad(d), spent = sum(onDay(date));
    const tone = !spent ? "" : limit && spent > 2 * limit ? "mdy-deep" : limit && spent > limit ? "mdy-over" : "mdy-light";
    const marks = [tone, date === today ? "mdy-today" : "", date === state.day ? "mdy-sel" : ""].join(" ");
    cells += `<button class="mdy-btn mdy-day ${marks}" data-act="day" data-v="${date}"><span>${d}</span><small>${short(spent)}</small></button>`;
  }
  const chosen = state.day && state.day.startsWith(ym(y, m)) ? state.day : "";
  const list = chosen ? onDay(chosen) : [];
  return monthNav() + card("Calendar", limit ? `<span>Daily limit ${money(Math.round(limit))}</span>` : "<span>Add income to see over-limit days</span>",
    `<div class="mdy-cal">${cells}</div>
     <div class="mdy-legend"><span><i class="mdy-light"></i>Light day</span><span><i class="mdy-over"></i>Over limit</span><span><i class="mdy-deep"></i>More than double</span></div>`)
    + (chosen ? card(Number(chosen.slice(8)) + " " + MONTHS[m], `<b>${money(sum(list))}</b>`, rows(list)) : "");
}

// ---------- drawing ----------
function draw() {
  const warning = unread ? `<div class="mdy-warn">${unread} line(s) in Expenses could not be read. Check the date (YYYY-MM-DD) and amount.</div>` : "";
  if (input.view === "calendar") root.innerHTML = warning + calendar();
  else if (input.view === "home") root.innerHTML = warning + tiles(false);
  else {
    const list = inMonth(state.y, state.m);
    const recent = list.map((e, i) => [e, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).slice(0, 8).map(p => p[0]);
    root.innerHTML = warning + monthNav() + tiles(true) + forms() + spending()
      + `<div class="mdy-two">${card("By category, " + MONTHS[state.m], "", list.length ? hbars(byCategory(list)) : empty("Nothing to show yet."))}
         ${card("Recent", "", rows(recent))}</div>`;
  }
}

// ---------- saving ----------
async function change(path, edit) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) throw new Error(path + " was not found.");
  await app.vault.process(file, edit);
}
const append = (text, row) => text.replace(/\s*$/, "") + "\n" + row + "\n";

async function addExpense() {
  const d = state.draft;
  const amount = number(d.amount), date = cleanDate(d.date || today);
  const item = String(d.item || "").replace(/[\[\]]|::/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  const category = d.category || "Food", paid = d.paid || "UPI";
  if (!(amount > 0)) { state.message = "Enter an amount above zero."; return draw(); }
  if (!date) { state.message = "Pick a date."; return draw(); }
  await change(files.expenses, text => append(text,
    `- [date:: ${date}] [item:: ${item || category}] [amount:: ${amount}] [category:: ${category}] [paid:: ${paid}]`));
  entries.push({ date, item: item || category, amount, category, paid });
  state.draft = { category, paid, date: d.date };
  state.message = "Added " + money(amount) + ".";
  draw();
}

async function saveIncome() {
  const value = number(state.draft.income), month = ym(state.y, state.m);
  if (!(value > 0)) { state.message = "Enter an income above zero."; return draw(); }
  await change(files.income, text => {
    const rowsOfFile = text.split("\n");
    const at = rowsOfFile.findIndex(r => /^\s*[-*+] /.test(r) && field(r, "month") === month);
    if (at < 0) return append(text, `- [month:: ${month}] [income:: ${value}]`);
    rowsOfFile[at] = `- [month:: ${month}] [income:: ${value}]`;
    return rowsOfFile.join("\n");
  });
  income[month] = value;
  state.draft.income = "";
  state.message = "Income saved for " + MONTHS[state.m] + " " + state.y + ".";
  draw();
}

function move(step) {
  const next = new Date(state.y, state.m + step, 1);
  state.y = next.getFullYear();
  state.m = next.getMonth();
  state.day = "";
  state.moved = !(state.y === now.getFullYear() && state.m === now.getMonth());
  if (!state.moved) state.day = today;
}

root.addEventListener("click", async event => {
  const button = event.target.closest("[data-act]");
  if (!button) return;
  const act = button.dataset.act, value = button.dataset.v;
  state.message = "";
  try {
    if (act === "add") return await addExpense();
    if (act === "income") return await saveIncome();
    if (act === "prev") move(-1);
    if (act === "next") move(1);
    if (act === "now") { state.moved = false; state.y = now.getFullYear(); state.m = now.getMonth(); state.day = today; }
    if (act === "period") state.period = value;
    if (act === "chart") state.chart = value;
    if (act === "day") state.day = value;
  } catch (error) {
    state.message = "Could not save: " + error.message;
  }
  draw();
});
root.addEventListener("input", event => {
  const name = event.target.dataset.d;
  if (name) state.draft[name] = event.target.value;
});

draw();
