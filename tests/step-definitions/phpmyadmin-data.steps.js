'use strict';

// The data: the rows of a table in the result grid (its columns, a row, a
// cell, sorting, the pages of rows, the quick filter, the "Search" tab), the
// SQL box and the answer of a query, inserting a row with the "Insert" form,
// editing and deleting a row, and the messages and the confirmation dialog of
// those actions.
//
// What a scenario makes, it removes: rows named "Webship test ..." are deleted
// at its end, and the build script's TIDY_ONLY removes the ones a stopped run
// left behind.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  clean,
  listed,
  splitList,
  settle,
  eventually,
  watchMessages,
  messages,
  openTab,
  breadcrumb,
  openTable,
  resultGrid,
  resultCounts,
  waitForResult,
  rowWith,
  confirmDialog,
  waitForConfirm,
  answerConfirm,
  typeQuery,
  sendQuery,
} = require('./phpmyadmin-helpers');

const GRID_HINT = 'The rows of a table, a SELECT or a search show in a grid (table.table_results) under a "Showing rows ..." line. Open a table first ("When I open the \\"...\\" table of the \\"...\\" database").';

/** The result grid, or a friendly error when the page has none. */
async function grid(world) {
  const g = await eventually(world, () => resultGrid(world), Boolean, () => friendly({ message: `No result grid on ${world.page.url()}.`, hint: GRID_HINT }), 5000);
  return g;
}

// ---------------------------------------------------------------------------
// The result grid
// ---------------------------------------------------------------------------

/**
 * The result says how many rows the query found in all ("Showing rows 0 - 24
 * (30 total ...").
 *
 * Example #1: Then the results should count 30 rows in all
 * Example #2: Then the results should count 12 rows in all
 * Example #3: And the results should count 1 row in all
 * Example #4: Then the results should count 7 rows in all
 * Example #5: And the results should count 5 rows in all
 */
Then(/^the results should count (\d+) rows? in all$/, async function (total) {
  await eventually(this, () => resultCounts(this), (c) => c && c.total === Number(total), (c) => friendly({
    message: c && c.text ? `Expected the results to count ${total} rows in all, the page says "${c.text}".` : `Expected the results to count ${total} rows in all, but the page has no "Showing rows ..." line.`,
    hint: GRID_HINT,
  }), 5000);
});

/**
 * The page of the results shows a number of rows (25 a page by default).
 *
 * Example #1: Then the results page should show 25 rows
 * Example #2: Then the results page should show 5 rows
 * Example #3: And the results page should show 1 row
 * Example #4: Then the results page should show 12 rows
 * Example #5: And the results page should show 7 rows
 */
Then(/^the results page should show (\d+) rows?$/, async function (count) {
  await eventually(this, () => resultGrid(this), (g) => g && g.rows.length === Number(count), (g) => friendly({
    message: g && g.rows ? `Expected the page of results to show ${count} rows, it shows ${g.rows.length}.` : `Expected ${count} rows, but the page has no result grid.`,
    hint: GRID_HINT,
  }), 5000);
});

/**
 * The result grid has the given columns, in their order.
 *
 * Example #1: Then the results should have the columns "id, sku, name, category, price, stock"
 * Example #2: Then the results should have the columns "name, city"
 * Example #3: And the results should have the columns "total"
 * Example #4: Then the results should have the columns "id, name, email, city, created_at"
 * Example #5: And the results should have the columns "category, products, stock"
 */
Then(/^the results should have the columns "([^"]*)"$/, async function (list) {
  const wanted = splitList(list);
  const g = await grid(this);
  if (g.columns.join(',') !== wanted.join(',')) {
    throw friendly({ message: `Expected the result columns ${listed(wanted)}, found ${listed(g.columns)}.`, hint: GRID_HINT });
  }
});

/**
 * A row of the result grid holds (or no row holds) a text in one of its cells.
 *
 * Example #1: Then the results should have a row with "Iron Pan"
 * Example #2: Then the results should not have a row with "Webship test customer"
 * Example #3: And the results should have a row with "Dina Moreau"
 * Example #4: Then the results should have a row with "Oslo"
 * Example #5: And the results should not have a row with "Webship test product"
 */
Then(/^the results should( not)* have a row with "([^"]*)"$/, async function (notCase, text) {
  await grid(this);
  const has = (g) => g && g.rows.some((r) => Object.values(r).some((v) => v === clean(text)));
  await eventually(this, () => resultGrid(this), (g) => has(g) === !notCase, (g) => friendly({
    message: notCase ? `Expected no row with "${text}", but the results hold one.` : `Expected a row with "${text}". First rows: ${listed(g && g.rows ? g.rows.slice(0, 10).map((r) => Object.values(r).join(' | ')) : [])}.`,
    hint: 'A cell must hold the text whole. Is the row on this page of the results (25 rows a page)?',
  }), 5000);
});

/**
 * A cell of the result grid: the value of a column in the row that holds a
 * text.
 *
 * Example #1: Then the "price" of the row with "Iron Pan" should be "10.50"
 * Example #2: Then the "city" of the row with "Dina Moreau" should be "Oslo"
 * Example #3: And the "stock" of the row with "K-018" should be "31"
 * Example #4: Then the "author" of the row with "Five Bridges" should be "Ines Varga"
 * Example #5: And the "city" of the row with "Webship test customer" should be "Bergen"
 */
Then(/^the "([^"]*)" of the row with "([^"]*)" should be "([^"]*)"$/, async function (column, text, value) {
  const g = await grid(this);
  if (!g.columns.includes(column)) throw friendly({ message: `The results have no column "${column}". Columns: ${listed(g.columns)}.`, hint: GRID_HINT });
  const row = g.rows.find((r) => Object.values(r).some((v) => v === clean(text)));
  if (!row) throw friendly({ message: `No row of the results holds "${text}".`, hint: 'Is the row on this page of the results?' });
  if (row[column] !== clean(value)) {
    throw friendly({ message: `Expected the "${column}" of the row with "${text}" to be "${value}", found "${row[column]}".`, hint: 'The value as the grid shows it (dates as stored, numbers with their decimals).' });
  }
});

/**
 * Sort the result grid by a column: a click on its heading (a second click
 * turns the order round). The page loads the rows again in that order.
 *
 * Example #1: When I sort the results by "price"
 * Example #2: When we sort the results by "name"
 * Example #3: And I sort the results by "stock"
 * Example #4: When I sort the results by "city"
 * Example #5: Then I sort the results by "price"
 */
When(/^(I |we )*sort the results by "([^"]*)"$/, async function (pronounCase, column) {
  const page = this.page;
  const heading = page.locator(`table.table_results thead th[data-column="${column.replace(/"/g, '\\"')}"] a`).first();
  if (!(await heading.count())) {
    const g = await grid(this);
    throw friendly({ message: `The results have no column "${column}" to sort by. Columns: ${listed(g.columns)}.`, hint: 'A click on a column heading of the grid sorts by it.' });
  }
  const before = page.url();
  await heading.click();
  await eventually(this, () => page.url(), (u) => u !== before, () => friendly({ message: `The results did not load again after a click on "${column}".`, hint: 'Sorting loads the rows again with ORDER BY in the address.' }));
  await waitForResult(this, `sorting by "${column}"`);
});

/**
 * The rows of the page of results are in order of a column (numbers as
 * numbers, the rest as text).
 *
 * Example #1: Then the results should be sorted by "price" ascending
 * Example #2: Then the results should be sorted by "price" descending
 * Example #3: And the results should be sorted by "name" ascending
 * Example #4: Then the results should be sorted by "stock" descending
 * Example #5: And the results should be sorted by "city" ascending
 */
Then(/^the results should be sorted by "([^"]*)" (ascending|descending)$/, async function (column, order) {
  const g = await grid(this);
  if (!g.columns.includes(column)) throw friendly({ message: `The results have no column "${column}". Columns: ${listed(g.columns)}.`, hint: GRID_HINT });
  const values = g.rows.map((r) => r[column]);
  const numeric = values.every((v) => v !== '' && !Number.isNaN(Number(v)));
  const cmp = (a, b) => (numeric ? Number(a) - Number(b) : a.localeCompare(b));
  const sorted = [...values].sort(cmp);
  if (order === 'descending') sorted.reverse();
  if (sorted.join('\u0000') !== values.join('\u0000')) {
    throw friendly({ message: `Expected the "${column}" column in ${order} order, found ${listed(values.slice(0, 8))}${values.length > 8 ? ' ...' : ''}.`, hint: 'Sort with "When I sort the results by ..." (a second click turns the order round).' });
  }
});

/**
 * Go to the next or the previous page of results, or the first or the last,
 * with the buttons above the grid.
 *
 * Example #1: When I go to the next page of results
 * Example #2: When we go to the previous page of results
 * Example #3: And I go to the last page of results
 * Example #4: When I go to the first page of results
 * Example #5: Then I go to the next page of results
 */
When(/^(I |we )*go to the (next|previous|first|last) page of results$/, async function (pronounCase, which) {
  const titles = { next: 'Next', previous: 'Previous', first: 'Begin', last: 'End' };
  const button = this.page.locator(`table.navigation input[title="${titles[which]}"]`).first();
  if (!(await button.count())) {
    throw friendly({ message: `No "${titles[which]}" button above the results.`, hint: 'The buttons show when the results hold more rows than a page (25) and the page is not already the first or the last.' });
  }
  const before = await resultCounts(this);
  await button.click();
  await eventually(this, () => resultCounts(this), (c) => c && (!before || c.first !== before.first), () => friendly({ message: `The ${which} page of results did not show.`, hint: GRID_HINT }));
  await settle(this);
});

/**
 * Type into the "Search this table" box above the grid: the rows of the page
 * that do not hold the text are hidden at once (nothing is sent to the
 * server).
 *
 * Example #1: When I filter the rows of the page with "Kite"
 * Example #2: When we filter the rows of the page with "Oslo"
 * Example #3: And I filter the rows of the page with "Toys"
 * Example #4: When I filter the rows of the page with "B-00"
 * Example #5: Then I filter the rows of the page with "example.com"
 */
When(/^(I |we )*filter the rows of the page with "([^"]*)"$/, async function (pronounCase, text) {
  const box = this.page.locator('input.filter_rows').first();
  if (!(await box.count())) throw friendly({ message: 'No "Search this table" box above the results.', hint: 'The box shows above the grid of a table\'s rows.' });
  await box.fill(text);
  await box.press('End');
});

/**
 * The rows of the page that are shown (not hidden by the quick filter).
 *
 * Example #1: Then the page should show 2 rows
 * Example #2: Then the page should show 1 row
 * Example #3: And the page should show 25 rows
 * Example #4: Then the page should show 7 rows
 * Example #5: And the page should show 0 rows
 */
Then(/^the page should show (\d+) rows?$/, async function (count) {
  const read = () => this.page.evaluate(() => [...document.querySelectorAll('table.table_results tbody tr')].filter((tr) => tr.offsetParent).length);
  await eventually(this, read, (n) => n === Number(count), (n) => friendly({ message: `Expected ${count} rows shown, ${typeof n === 'number' ? n : 'none'} are.`, hint: 'The "Search this table" box hides the rows of the page that do not hold its text.' }), 5000);
});

/**
 * Search the table open with its "Search" tab: a value for a column (a list
 * for a column of set values), "Go", and the rows found show.
 *
 * Example #1: When I search the table for "Toys" in "category"
 * Example #2: When we search the table for "Oslo" in "city"
 * Example #3: And I search the table for "Iron Pan" in "name"
 * Example #4: When I search the table for "Ines Varga" in "author"
 * Example #5: Then I search the table for "K-018" in "sku"
 */
When(/^(I |we )*search the table for "([^"]*)" in "([^"]*)"$/, async function (pronounCase, value, column) {
  const page = this.page;
  if (!(await page.locator('#tbl_search_form').count())) await openTab(this, 'Search');
  const id = await page.evaluate((c) => {
    const tr = [...document.querySelectorAll('#tbl_search_form #fieldset_table_qbe tbody tr')].find((r) => r.querySelector('th') && r.querySelector('th').textContent.trim() === c);
    const field = tr && tr.querySelector('[name^="criteriaValues"]');
    return field ? `${field.tagName.toLowerCase()}#${field.id}` : null;
  }, column);
  if (!id) {
    const columns = await page.evaluate(() => [...document.querySelectorAll('#tbl_search_form #fieldset_table_qbe tbody th')].map((th) => th.textContent.trim()));
    throw friendly({ message: `The "Search" form has no column "${column}". Columns: ${listed(columns)}.`, hint: 'The form lists every column of the table, with an operator and a value.' });
  }
  if (id.startsWith('select')) await page.locator(id).selectOption({ label: value });
  else await page.locator(id).fill(value);
  await page.locator('#tbl_search_form input[type="submit"][name="submit"]').click();
  await waitForResult(this, `the search for "${value}"`);
});

// ---------------------------------------------------------------------------
// The SQL box
// ---------------------------------------------------------------------------

/**
 * Run a query in the SQL box of the page (the "SQL" tab is opened first when
 * the page has no box). The query runs against the database or the table
 * open. A query that changes or removes data is confirmed first by the
 * browser's own dialog: write "Given I will accept the next dialog" before it.
 *
 * Example #1: When I run the SQL query "SELECT name, city FROM customers WHERE city = 'Oslo'"
 * Example #2: When we run the SQL query "SELECT COUNT(*) AS total FROM products"
 * Example #3: And I run the SQL query "SELEKT * FROM customers"
 * Example #4: When I run the SQL query "SELECT * FROM stock_by_category"
 * Example #5: Then I run the SQL query "UPDATE products SET stock = stock WHERE id = 1"
 */
When(/^(I |we )*run the SQL query "(.*)"$/, { timeout: 120000 }, async function (pronounCase, query) {
  if (!(await this.page.locator('#sqlquery').count())) await openTab(this, 'SQL');
  await typeQuery(this, query);
  await sendQuery(this);
});

/**
 * Run a query of several lines in the SQL box of the page.
 *
 * Example #1: When I run the SQL query:
 * Example #2: When we run the SQL query:
 * Example #3: And I run the SQL query:
 * Example #4: Then I run the SQL query:
 * Example #5: Given I run the SQL query:
 */
When(/^(I |we )*run the SQL query:$/, { timeout: 120000 }, async function (pronounCase, docString) {
  if (!(await this.page.locator('#sqlquery').count())) await openTab(this, 'SQL');
  await typeQuery(this, docString);
  await sendQuery(this);
});

/**
 * The page shows a success message (a green box, or a notice that passes)
 * that holds the text.
 *
 * Example #1: Then I should see the success message "1 row inserted."
 * Example #2: Then I should see the success message "1 row affected."
 * Example #3: And I should see the success message "Your SQL query has been executed successfully."
 * Example #4: Then we should see the success message "Import has been successfully finished"
 * Example #5: And I should see the success message "The row has been deleted."
 */
Then(/^(I |we )*should see the success message "([^"]*)"$/, async function (pronounCase, text) {
  const wanted = clean(text);
  await eventually(this, () => messages(this), (m) => m && [...m.success, ...m.notice].some((t) => t.includes(wanted)), (m) => friendly({
    message: `Expected a success message with "${text}". ${m && m.success ? `Success: ${listed(m.success)}; errors: ${listed(m.error)}; notices: ${listed(m.notice)}.` : ''}`,
    hint: 'A finished action shows a green box ("1 row inserted.", "Showing rows ...") or a short notice at the top that fades.',
  }));
});

/**
 * The page shows an error message (a red box) that holds the text: the
 * server's own answer, with its error number.
 *
 * Example #1: Then I should see the error message "#1064 - You have an error in your SQL syntax"
 * Example #2: Then I should see the error message "INSERT command denied to user 'viewer'"
 * Example #3: And I should see the error message "#1142"
 * Example #4: Then we should see the error message "No Privileges"
 * Example #5: And I should see the error message "DELETE command denied"
 */
Then(/^(I |we )*should see the error message "([^"]*)"$/, async function (pronounCase, text) {
  const wanted = clean(text);
  await eventually(this, () => messages(this), (m) => m && m.error.some((t) => t.includes(wanted)), (m) => friendly({
    message: `Expected an error message with "${text}". ${m && m.error ? `Errors: ${listed(m.error)}; success: ${listed(m.success)}.` : ''}`,
    hint: 'The server\'s refusal shows in a red box under the SQL box, or at the top of the page, with its error number ("#1142 - ...").',
  }));
});

/**
 * The page shows no error message (no red box).
 *
 * Example #1: Then I should see no error message
 * Example #2: Then we should see no error message
 * Example #3: And I should see no error message
 * Example #4: Then I should see no error message
 * Example #5: And we should see no error message
 */
Then(/^(I |we )*should see no error message$/, async function (_unused1) {
  await settle(this);
  const m = await messages(this);
  if (m.error.length) throw friendly({ message: `Expected no error message, found ${listed(m.error)}.`, hint: 'Read the red box: it carries the server\'s own answer and its error number.' });
});

// ---------------------------------------------------------------------------
// Rows: insert, edit, delete
// ---------------------------------------------------------------------------

/** Fill the first row of the Insert/Edit form: a map of column to value. */
async function fillRowForm(world, values) {
  const page = world.page;
  await page.waitForSelector('#insertForm', { timeout: 15000 }).catch(() => {
    throw friendly({ message: `No row form on ${page.url()}.`, hint: 'The "Insert" tab of a table, or "Edit" in a row of its results, opens the form.' });
  });
  for (const [column, value] of Object.entries(values)) {
    const id = await page.evaluate((c) => {
      const table = document.querySelector('#insertForm table.insertRowTable');
      const tr = table && [...table.querySelectorAll('tbody tr')].find((r) => r.querySelector('td') && r.querySelector('td').textContent.replace(/\s+/g, ' ').trim() === c);
      const field = tr && tr.querySelector('td:last-child input:not([type=hidden]):not([type=checkbox]), td:last-child textarea, td:last-child select');
      return field ? `${field.tagName.toLowerCase()}#${field.id}` : null;
    }, column);
    if (!id) {
      const columns = await page.evaluate(() => [...document.querySelectorAll('#insertForm table.insertRowTable:first-of-type tbody tr')].map((r) => (r.querySelector('td') || r).textContent.replace(/\s+/g, ' ').trim()));
      throw friendly({ message: `The row form has no column "${column}". Columns: ${listed(columns)}.`, hint: 'The form lists the columns of the table by name, each with its value field.' });
    }
    const field = page.locator(id);
    if (id.startsWith('select')) await field.selectOption({ label: value });
    else await field.fill(value);
  }
}

/** Send the row form with its "Go" button at the foot and wait for the answer. */
async function sendRowForm(world) {
  const page = world.page;
  await watchMessages(world);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && /route=\/table\/replace/.test(r.url()), { timeout: 30000 }).catch(() => {}),
    page.locator('#insertForm #buttonYes').click(),
  ]);
  await page.waitForTimeout(50);
  await settle(world);
}

/** A data table of a step (| column | value |) as a map. */
function columnValues(dataTable) {
  const rows = dataTable.raw();
  const body = rows.length && /^column$/i.test(rows[0][0]) ? rows.slice(1) : rows;
  return Object.fromEntries(body.map(([c, v]) => [clean(c), v]));
}

/**
 * Insert a row into a table with its "Insert" form: the columns and their
 * values (columns left out keep their default; an id that counts up by itself
 * is left out). The step opens the table first.
 *
 * Example #1: When I insert a row into the "customers" table of the "webship_shop" database with:
 * Example #2: When we insert a row into the "products" table of the "webship_shop" database with:
 * Example #3: And I insert a row into the "books" table of the "webship_library" database with:
 * Example #4: Given I insert a row into the "customers" table of the "webship_shop" database with:
 * Example #5: When I insert a row into the "orders" table of the "webship_shop" database with:
 */
When(/^(I |we )*insert a row into the "([^"]*)" table of the "([^"]*)" database with:$/, async function (pronounCase, table, db, dataTable) {
  await openTable(this, db, table);
  await openTab(this, 'Insert');
  await fillRowForm(this, columnValues(dataTable));
  await sendRowForm(this);
});

/**
 * Edit the row of the results that holds a text: "Edit" in that row, the new
 * values of the columns given, and "Go".
 *
 * Example #1: When I edit the row with "Webship test customer" with:
 * Example #2: When we edit the row with "Webship test product" with:
 * Example #3: And I edit the row with "Webship test book" with:
 * Example #4: Given I edit the row with "Webship test customer" with:
 * Example #5: When I edit the row with "webship.test@example.com" with:
 */
When(/^(I |we )*edit the row with "([^"]*)" with:$/, async function (pronounCase, text, dataTable) {
  const row = await rowWith(this, text);
  await row.locator('td.edit_row_anchor a').first().click();
  await settle(this);
  await fillRowForm(this, columnValues(dataTable));
  await sendRowForm(this);
});

/**
 * Start to delete the row of the results that holds a text: "Delete" in that
 * row. The page asks to confirm (answer with "When I confirm" or "When I
 * cancel").
 *
 * Example #1: When I start to delete the row with "Webship test customer"
 * Example #2: When we start to delete the row with "Webship test product"
 * Example #3: And I start to delete the row with "Webship test book"
 * Example #4: When I start to delete the row with "Iron Pan"
 * Example #5: Given I start to delete the row with "webship.test@example.com"
 */
When(/^(I |we )*start to delete the row with "([^"]*)"$/, async function (pronounCase, text) {
  const row = await rowWith(this, text);
  await watchMessages(this);
  await row.locator('a.delete_row').first().click();
  await waitForConfirm(this, `"Delete" in the row with "${text}"`);
});

/**
 * Delete the row of the results that holds a text: "Delete" in that row and
 * "OK" in the confirmation. The row leaves the grid.
 *
 * Example #1: When I delete the row with "Webship test customer"
 * Example #2: When we delete the row with "Webship test product"
 * Example #3: And I delete the row with "Webship test book"
 * Example #4: Then I delete the row with "Webship test customer"
 * Example #5: Given I delete the row with "webship.test@example.com"
 */
When(/^(I |we )*delete the row with "([^"]*)"$/, async function (pronounCase, text) {
  const row = await rowWith(this, text);
  await watchMessages(this);
  await row.locator('a.delete_row').first().click();
  await answerConfirm(this, 'OK');
  await eventually(this, () => resultGrid(this), (g) => !g || !g.rows.some((r) => Object.values(r).includes(clean(text))), () => friendly({
    message: `The row with "${text}" is still in the results after "OK".`,
    hint: 'Read the messages of the page: the server may have refused the delete (a red box with its error number).',
  }));
});

/**
 * The confirmation dialog is open and asks a question that holds the text.
 *
 * Example #1: Then the confirmation should ask "Do you really want to execute"
 * Example #2: Then the confirmation should ask "DELETE FROM customers"
 * Example #3: And the confirmation should ask "You are about to DESTROY a complete table!"
 * Example #4: Then the confirmation should ask "DROP TABLE"
 * Example #5: And the confirmation should ask "Do you really want to execute"
 */
Then(/^the confirmation should ask "([^"]*)"$/, async function (text) {
  const dialog = await waitForConfirm(this, 'the action');
  const said = clean(await dialog.innerText());
  if (!said.includes(clean(text))) {
    throw friendly({ message: `Expected the confirmation to ask "${text}", it says "${said}".`, hint: 'The dialog quotes the statement it is about to send.' });
  }
});

/**
 * Answer the open confirmation dialog: "OK" to go on, "Cancel" to leave
 * everything as it is.
 *
 * Example #1: When I confirm
 * Example #2: When I cancel
 * Example #3: And we confirm
 * Example #4: Then I cancel
 * Example #5: And I confirm
 */
When(/^(I |we )*(confirm|cancel)$/, async function (pronounCase, answer) {
  await answerConfirm(this, answer === 'confirm' ? 'OK' : 'Cancel');
  if (await confirmDialog(this)) {
    throw friendly({ message: 'The confirmation dialog is still open after the answer.', hint: 'Answer it with "OK" or "Cancel".' });
  }
});

/**
 * The table open is the one the page shows (after a form sent, its rows show
 * again): the breadcrumb names it and its rows are listed.
 *
 * Example #1: When I browse the table again
 * Example #2: When we browse the table again
 * Example #3: And I browse the table again
 * Example #4: Then I browse the table again
 * Example #5: Given I browse the table again
 */
When(/^(I |we )*browse the table again$/, async function (_unused1) {
  const b = await breadcrumb(this);
  if (!b.table) throw friendly({ message: 'No table is open.', hint: 'Open a table first ("When I open the \\"...\\" table of the \\"...\\" database").' });
  await openTab(this, 'Browse');
  await waitForResult(this, `browsing "${b.table}"`);
});
