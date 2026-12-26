/**
 * My Money Diary
 * 1. Redraws a Dashboard chart when its Bar / Line / Pie dropdown changes.
 * 2. Adds the menu Money Diary > Fit to this screen, which widens or narrows every tab.
 * The week, month and year dropdowns work without this script.
 */
const DASHBOARD = 'Dashboard';
const HELPER = 'Helper'; // hidden tab that holds the calculations

// Keyed by the chart's type dropdown: where the chart sits and which Helper columns feed it.
// Each chart is four columns wide and runs from `row` down to `lastRow`.
const CHARTS = {
  N12: { row: 13, lastRow: 28, column: 11, offset: 0, first: 27, // this-week chart, data from column AA
         labels: 'AA1:AA8', bars: 'AA1:AC8', totals: 'AD1:AD8', categories: 'AE1:AF11' },
  R12: { row: 13, lastRow: 28, column: 15, offset: 4, first: 33, // month chart, data from column AG
         labels: 'AG1:AG32', bars: 'AG1:AI32', totals: 'AJ1:AJ32', categories: 'AK1:AL11' },
  N30: { row: 31, lastRow: 41, column: 11, offset: 0, first: 39, // year chart, data from column AM
         labels: 'AM1:AM13', bars: 'AM1:AO13', totals: 'AP1:AP13', categories: 'AQ1:AR11' }
};

const CARD = '#FFFFFF';
const OLIVE = '#6A7E3F';
const DEEP = '#4C5C2D';
const CORAL = '#D96868';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Money Diary')
    .addItem('Fit to this screen', 'fitToThisScreen')
    .addToUi();
}

function fitToThisScreen() {
  // Only the browser knows how wide the screen is, so a small box reads it and sends it back.
  const page = HtmlService.createHtmlOutput(
    '<p style="font-family:sans-serif">Fitting the sheet to your screen…</p>' +
    '<script>google.script.run' +
    '.withSuccessHandler(function () { google.script.host.close(); })' +
    '.withFailureHandler(function (e) { document.body.textContent = e.message; })' +
    '.fitWidth(window.screen.availWidth);</script>'
  ).setWidth(320).setHeight(90);
  SpreadsheetApp.getUi().showModalDialog(page, 'Money Diary');
}

function fitWidth(screenWidth) {
  // Leave room for the row numbers, the scrollbar and the icon strip on the right.
  const room = Math.max(1000, screenWidth - 120);
  const book = SpreadsheetApp.getActive();

  const dashboard = book.getSheetByName(DASHBOARD);
  const side = Math.max(28, Math.min(42, Math.round(30 * room / 1234)));
  dashboard.setColumnWidths(2, 7, side); // B:H, the sidebar calendar
  dashboard.setColumnWidths(11, 8, Math.floor((room - 24 - 7 * side) / 8)); // K:R, tiles and charts
  SpreadsheetApp.flush();
  Object.keys(CHARTS).forEach(key =>
    drawChart_(dashboard, CHARTS[key], String(dashboard.getRange(key).getValue())));

  const home = book.getSheetByName('Home');
  if (home) home.setColumnWidths(2, 12, Math.floor((room - 48) / 12)); // B:M, the landing page
  book.getSheetByName('Calendar').setColumnWidths(2, 7, Math.floor((room - 60) / 7));
  fitColumns_(book.getSheetByName('Expenses'), [200, 520, 260, 240, 240, 340], room);
  fitColumns_(book.getSheetByName('Income'), [600, 600, 600], room);
}

/** Shares the width between columns in the same proportions as `shape`. */
function fitColumns_(sheet, shape, room) {
  const total = shape.reduce((sum, width) => sum + width, 0);
  shape.forEach((width, i) => sheet.setColumnWidth(i + 1, Math.floor(width * room / total)));
}

function onEdit(e) {
  if (!e) return;
  const sheet = e.range.getSheet();
  const spot = CHARTS[e.range.getA1Notation()];
  if (sheet.getName() !== DASHBOARD || !spot) return;
  drawChart_(sheet, spot, String(e.range.getValue()));
}

function drawChart_(sheet, spot, type) {
  const data = SpreadsheetApp.getActive().getSheetByName(HELPER);
  // Sized from the sheet, so the chart still fits if you resize columns or rows.
  let width = -4;
  for (let c = spot.column; c < spot.column + 4; c++) width += sheet.getColumnWidth(c);
  let height = -2;
  for (let r = spot.row; r <= spot.lastRow; r++) height += sheet.getRowHeight(r);

  const builder = sheet.newChart()
    .setPosition(spot.row, spot.column, spot.offset, 0)
    .setNumHeaders(1)
    .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
    .setOption('width', width)
    .setOption('height', height)
    .setOption('backgroundColor', CARD)
    .setOption('fontName', 'Nunito');

  if (type === 'Pie') {
    // Spending by category
    const colors = [DEEP, CORAL, OLIVE, '#F0A8A8', '#9BAE72',
                    '#A94444', '#C9D6AC', '#F3D3D3', '#2F3A1B', '#E88B8B'];
    builder
      .setChartType(Charts.ChartType.PIE)
      .addRange(data.getRange(spot.categories))
      .setOption('colors', colors)
      .setOption('slices', colors.map(color => ({ color: color })))
      .setOption('pieSliceText', 'percentage')
      .setOption('legend', { position: 'right' });
  } else if (type === 'Line') {
    // Spending over time
    builder
      .setChartType(Charts.ChartType.LINE)
      .addRange(data.getRange(spot.labels))
      .addRange(data.getRange(spot.totals))
      .setOption('colors', [OLIVE])
      .setOption('pointSize', 6)
      .setOption('legend', { position: 'none' })
      .setOption('vAxis', { minValue: 0 });
  } else {
    // Horizontal bars, with today (or this month) in coral
    builder
      .setChartType(Charts.ChartType.BAR)
      .addRange(data.getRange(spot.bars))
      .setOption('isStacked', true)
      .setOption('colors', [OLIVE, CORAL])
      .setOption('legend', { position: 'none' })
      .setOption('hAxis', { minValue: 0 });
  }

  // Replace only the chart fed by this block of columns, leaving the others alone.
  sheet.getCharts()
    .filter(chart => chart.getRanges().some(r => r.getColumn() >= spot.first && r.getColumn() < spot.first + 6))
    .forEach(chart => sheet.removeChart(chart));
  sheet.insertChart(builder.build());
}
