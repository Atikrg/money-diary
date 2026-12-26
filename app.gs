/**
 * Money Diary mobile app: server side.
 * Reads and writes the Expenses and Income tabs of the spreadsheet this script belongs to.
 */
const MD = {
  expensesTab: 'Expenses',
  incomeTab: 'Income',
  categories: ['Food', 'Groceries', 'Travel', 'Home', 'Bills',
               'Shopping', 'Fun', 'Health', 'Gifts', 'Other'],
  payments: ['UPI', 'Card', 'Cash', 'Net banking']
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Money Diary')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .addMetaTag('apple-mobile-web-app-capable', 'yes');
}

function getData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = ss.getSpreadsheetTimeZone();
  const sheet = ss.getSheetByName(MD.expensesTab);
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, 6).getValues() : [];
  const entries = [];

  rows.forEach(function (r, i) {
    const entry = toEntry_(r, i + 2, tz);
    if (entry) entries.push(entry);
  });

  return {
    entries: entries,
    income: readIncome_(ss, tz),
    today: Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'),
    categories: MD.categories,
    payments: MD.payments
  };
}

function addExpense(x) {
  validate_(x);
  withLock_(function (ss, sheet) {
    const row = sheet.getLastRow() + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
    const date = Utilities.parseDate(x.date, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
    sheet.getRange(row, 1, 1, 6).setValues([[
      date, safeText_(x.item) || x.category, x.category, Number(x.amount), x.paid, safeText_(x.note)
    ]]);
  });
  return getData();
}

function updateExpense(change) {
  const old = change.entry;
  const x = change.values;
  validate_(x, old);
  withLock_(function (ss, sheet) {
    checkUnchanged_(ss, sheet, old);
    const tz = ss.getSpreadsheetTimeZone();
    const next = [x.date, String(x.item || '').trim() || x.category, x.category,
                  Number(x.amount), x.paid, String(x.note || '').trim()];
    const before = [old.date, old.item, old.category, old.amount, old.paid, old.note];
    // Only changed cells are written, so everything else in the row stays as it was.
    next.forEach(function (value, i) {
      if (value === before[i]) return;
      if (i === 0) value = Utilities.parseDate(value, tz, 'yyyy-MM-dd');
      if (i === 1 || i === 5) value = safeText_(value);
      sheet.getRange(old.row, i + 1).setValue(value);
    });
  });
  return getData();
}

function deleteExpense(entry) {
  withLock_(function (ss, sheet) {
    checkUnchanged_(ss, sheet, entry);
    sheet.deleteRow(entry.row);
  });
  return getData();
}

// Adds income for a month, or edits it when x.original holds the record being changed.
function saveIncome(x) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.month)) throw new Error('Pick a month.');
  if (!(Number(x.salary) > 0)) throw new Error('Enter an amount above zero.');
  const salary = Number(x.salary);
  const note = String(x.note || '').trim().slice(0, 200);
  const old = x.original || null;

  withLock_(function (ss) {
    const sheet = incomeSheet_(ss);
    const tz = ss.getSpreadsheetTimeZone();
    const months = readIncome_(ss, tz);
    const from = old ? findIncome_(months, old) : 0;
    const moving = old && old.month !== x.month;
    let row = from;

    if (!old || moving) {
      const to = months[x.month];
      if (to && to.recorded) throw new Error('That month already has income. Edit it instead.');
      row = to ? oneRow_(to) : appendMonth_(sheet, x.month, tz);
    }
    if (!old || moving || salary !== old.salary) sheet.getRange(row, 2).setValue(salary);
    // A blank note on a new entry leaves whatever is already in the cell.
    const writeNote = old && !moving ? note !== old.note : note !== '';
    if (writeNote) sheet.getRange(row, 3).setValue(safeText_(note));
    // Clear the old month only after the new one is written.
    if (moving) sheet.getRange(from, 2, 1, 2).setValues([['', '']]);
  });
  return getData();
}

// Clears the amount and note but keeps the month's row in the sheet.
function deleteIncome(old) {
  withLock_(function (ss) {
    const sheet = incomeSheet_(ss);
    const row = findIncome_(readIncome_(ss, ss.getSpreadsheetTimeZone()), old);
    sheet.getRange(row, 2, 1, 2).setValues([['', '']]);
  });
  return getData();
}

// Income by month, for example { '2027-01': { salary: 0, note: '', recorded: false, rows: [14] } }.
function readIncome_(ss, tz) {
  const sheet = ss.getSheetByName(MD.incomeTab);
  const months = {};
  if (!sheet || sheet.getLastRow() < 2) return months;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues().forEach(function (r, i) {
    if (!isDate_(r[0])) return;
    const key = Utilities.formatDate(r[0], tz, 'yyyy-MM');
    const month = months[key] || (months[key] = { salary: 0, note: '', recorded: false, rows: [] });
    month.salary += Number(r[1]) || 0;
    month.note = month.note || String(r[2]);
    month.recorded = month.recorded || r[1] !== '';
    month.rows.push(i + 2);
  });
  return months;
}

function incomeSheet_(ss) {
  const sheet = ss.getSheetByName(MD.incomeTab);
  if (!sheet) throw new Error('The Income tab is missing.');
  return sheet;
}

function oneRow_(month) {
  if (month.rows.length > 1) {
    throw new Error('This month has more than one row in the Income tab. Edit it there.');
  }
  return month.rows[0];
}

// The row of an income record, as long as it still matches what the app showed.
function findIncome_(months, old) {
  const found = months[old.month];
  if (!found || !found.recorded || found.salary !== old.salary || found.note !== old.note) {
    throw new Error('That income changed in the sheet. Refresh and try again.');
  }
  return oneRow_(found);
}

// A month that is not listed yet goes under the last filled month.
function appendMonth_(sheet, month, tz) {
  const column = sheet.getRange(1, 1, sheet.getMaxRows(), 1).getValues();
  let last = column.length;
  while (last > 1 && column[last - 1][0] === '') last--;
  if (last + 1 > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
  sheet.getRange(last + 1, 1).setValue(Utilities.parseDate(month + '-01', tz, 'yyyy-MM-dd'));
  sheet.getRange(last + 1, 1).setNumberFormat('mmmm yyyy');
  return last + 1;
}

function toEntry_(r, row, tz) {
  if (!isDate_(r[0]) || typeof r[3] !== 'number') return null;
  return {
    row: row,
    date: Utilities.formatDate(r[0], tz, 'yyyy-MM-dd'),
    item: String(r[1]),
    category: String(r[2]).replace(/^[^A-Za-z]+/, ''), // drops an icon from older rows
    amount: r[3],
    paid: String(r[4]),
    note: String(r[5])
  };
}

function validate_(x, old) {
  if (!(Number(x.amount) > 0)) throw new Error('Enter an amount above zero.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date)) throw new Error('Pick a date.');
  if (MD.categories.indexOf(x.category) === -1 && !(old && x.category === old.category)) {
    throw new Error('Pick a category.');
  }
  if (MD.payments.indexOf(x.paid) === -1 && !(old && x.paid === old.paid)) {
    throw new Error('Pick how you paid.');
  }
}

// Rows can move if the sheet was edited, so check it is still the same entry.
function checkUnchanged_(ss, sheet, entry) {
  const r = sheet.getRange(entry.row, 1, 1, 6).getValues()[0];
  const now = toEntry_(r, entry.row, ss.getSpreadsheetTimeZone());
  const same = now && ['date', 'item', 'category', 'amount', 'paid', 'note'].every(function (key) {
    return now[key] === entry[key];
  });
  if (!same) throw new Error('That entry changed in the sheet. Refresh and try again.');
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    work(ss, ss.getSheetByName(MD.expensesTab));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function isDate_(value) {
  return Object.prototype.toString.call(value) === '[object Date]';
}

// Stops typed text from being run as a spreadsheet formula.
function safeText_(value) {
  const text = String(value || '').trim().slice(0, 200);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}
