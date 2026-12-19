'use strict';

// Export and import, dropping a table, and the user accounts: the overview,
// an account's global privileges and its privileges on a database, the refusal
// for an account that may not manage them, and the "Change password" dialog's
// refusals (the suite never changes a password, creates or deletes an account).

const fs = require('fs');
const path = require('path');
const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  splitList,
  appUrl,
  open,
  settle,
  eventually,
  watchMessages,
  messages,
  openTab,
  breadcrumb,
  openDatabase,
  openTable,
  tableNames,
  answerConfirm,
  waitForConfirm,
} = require('./phpmyadmin-helpers');

const FORMATS_HINT = 'The "Format" list of the "Export" tab names the formats as it shows them: "SQL", "CSV", "JSON", "XML", "YAML", "CSV for MS Excel", ...';

/** Choose a format on the "Export" tab and press "Export"; keeps the file downloaded on the world. */
async function exportAs(world, format) {
  const page = world.page;
  const select = page.locator('#plugins');
  await select.waitFor({ state: 'attached', timeout: budget(world) }).catch(() => {
    throw friendly({ message: `No "Format" list on ${page.url()}.`, hint: 'Open the "Export" tab of the server, a database or a table.' });
  });
  const labels = (await select.locator('option').allTextContents()).map(clean);
  if (!labels.includes(clean(format))) throw friendly({ message: `The "Format" list has no "${format}". It has: ${listed(labels)}.`, hint: FORMATS_HINT });
  await select.selectOption({ label: format });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: budget(world) * 2 }),
    page.locator('#buttonGo').click(),
  ]);
  const file = await download.path();
  world.__dbExport = { name: download.suggestedFilename(), text: fs.readFileSync(file, 'utf8') };
}

/**
 * Export a table, quickly (the "Quick" method), in a format of the "Format"
 * list: the file the browser downloads is kept for the next steps.
 *
 * Example #1: When I export the "customers" table of the "webship_shop" database as "CSV"
 * Example #2: When we export the "products" table of the "webship_shop" database as "SQL"
 * Example #3: And I export the "books" table of the "webship_library" database as "JSON"
 * Example #4: When I export the "orders" table of the "webship_shop" database as "XML"
 * Example #5: Then I export the "customers" table of the "webship_shop" database as "YAML"
 */
When(/^(I |we )*export the "([^"]*)" table of the "([^"]*)" database as "([^"]*)"$/, { timeout: 120000 }, async function (pronounCase, table, db, format) {
  await openTable(this, db, table);
  await openTab(this, 'Export');
  await exportAs(this, format);
});

/**
 * Export a whole database, quickly, in a format of the "Format" list.
 *
 * Example #1: When I export the "webship_shop" database as "SQL"
 * Example #2: When we export the "webship_library" database as "SQL"
 * Example #3: And I export the "webship_shop" database as "JSON"
 * Example #4: When I export the "webship_library" database as "CSV"
 * Example #5: Then I export the "webship_shop" database as "XML"
 */
When(/^(I |we )*export the "([^"]*)" database as "([^"]*)"$/, { timeout: 120000 }, async function (pronounCase, db, format) {
  await openDatabase(this, db);
  await openTab(this, 'Export');
  await exportAs(this, format);
});

/**
 * The name of the file the last export downloaded.
 *
 * Example #1: Then the exported file should be named "customers.csv"
 * Example #2: Then the exported file should be named "webship_shop.sql"
 * Example #3: And the exported file should be named "books.json"
 * Example #4: Then the exported file should be named "orders.xml"
 * Example #5: And the exported file should be named "webship_library.sql"
 */
Then(/^the exported file should be named "([^"]*)"$/, async function (name) {
  if (!this.__dbExport) throw friendly({ message: 'No file was exported in this scenario.', hint: 'Export first ("When I export the \\"...\\" table of the \\"...\\" database as \\"CSV\\"").' });
  if (this.__dbExport.name !== name) throw friendly({ message: `Expected the exported file to be named "${name}", it is "${this.__dbExport.name}".`, hint: 'The file is named after the table or the database, with the extension of the format.' });
});

/**
 * The file the last export downloaded holds (or does not hold) a text.
 *
 * Example #1: Then the exported file should contain "Amal Haddad"
 * Example #2: Then the exported file should contain "CREATE TABLE `products`"
 * Example #3: And the exported file should not contain "Webship test"
 * Example #4: Then the exported file should contain "\"name\",\"email\""
 * Example #5: And the exported file should contain "The Lantern Road"
 */
Then(/^the exported file should( not)* contain "(.*)"$/, async function (notCase, raw) {
  if (!this.__dbExport) throw friendly({ message: 'No file was exported in this scenario.', hint: 'Export first.' });
  const text = raw.replace(/\\"/g, '"');
  const has = this.__dbExport.text.includes(text);
  if (has === Boolean(notCase)) {
    throw friendly({
      message: notCase ? `Expected "${this.__dbExport.name}" not to contain "${text}", but it does.` : `Expected "${this.__dbExport.name}" to contain "${text}". It starts: "${clean(this.__dbExport.text.slice(0, 300))}".`,
      hint: 'The text must appear as the format writes it (CSV quotes every value, SQL quotes names with back quotes).',
    });
  }
});

/**
 * Import a file into a database with its "Import" tab: the file chosen, the
 * format guessed from its name, "Import". A path is read from the project
 * folder (where cucumber-js runs) or from the pack's own fixtures.
 *
 * Example #1: When I import the file "tests/fixtures/import.sql" into the "webship_shop" database
 * Example #2: When we import the file "tests/fixtures/import.sql" into the "webship_library" database
 * Example #3: And I import the file "tests/fixtures/import.sql" into the "webship_shop" database
 * Example #4: When I import the file "fixtures/import.sql" into the "webship_shop" database
 * Example #5: Given I import the file "tests/fixtures/import.sql" into the "webship_shop" database
 */
When(/^(I |we )*import the file "([^"]*)" into the "([^"]*)" database$/, { timeout: 120000 }, async function (pronounCase, file, db) {
  const candidates = [path.resolve(process.cwd(), file), path.resolve(__dirname, '..', file), path.resolve(__dirname, '..', '..', file)];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw friendly({ message: `No file "${file}" (looked in ${candidates.join(', ')}).`, hint: 'Give a path from the project folder; the pack ships tests/fixtures/import.sql.' });
  await openDatabase(this, db);
  await openTab(this, 'Import');
  const page = this.page;
  await page.locator('#input_import_file').setInputFiles(found);
  await watchMessages(this);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && /route=\/import/.test(r.url()), { timeout: budget(this) * 2 }).catch(() => {}),
    page.locator('#buttonGo').click(),
  ]);
  await settle(this);
  await eventually(this, () => messages(this), (m) => m.success.length || m.error.length, () => friendly({ message: 'The import sent the file, but no message showed.', hint: 'The answer of an import is a green box ("Import has been successfully finished, ...") or a red one.' }));
});

/**
 * Drop a table of the database open: "Drop" in its row of the structure page
 * and "OK" in the confirmation. The table leaves the list.
 *
 * Example #1: When I drop the "webship_test_import" table
 * Example #2: When we drop the "webship_test_import" table
 * Example #3: And I drop the "webship_test_notes" table
 * Example #4: Then I drop the "webship_test_import" table
 * Example #5: Given I drop the "webship_test_copy" table
 */
When(/^(I |we )*drop the "([^"]*)" table$/, async function (pronounCase, table) {
  const page = this.page;
  const b = await breadcrumb(this);
  if (!b.database) throw friendly({ message: 'No database is open.', hint: 'Open the database first ("When I open the \\"...\\" database").' });
  if (b.table) await openDatabase(this, b.database);
  else await openTab(this, 'Structure');
  const row = page.locator('table.data tbody tr[id^="row_tbl_"]').filter({ has: page.locator('th a', { hasText: new RegExp(`^\\s*${table}\\s*$`) }) }).first();
  if (!(await row.count())) throw friendly({ message: `The database "${b.database}" has no table "${table}". Tables: ${listed(await tableNames(this))}.`, hint: 'Its structure page lists its tables.' });
  await watchMessages(this);
  await row.locator('a.drop_table_anchor, a:has-text("Drop")').first().click();
  await waitForConfirm(this, `"Drop" in the row of "${table}"`);
  await answerConfirm(this, 'OK');
  await eventually(this, () => tableNames(this), (names) => !names.includes(table), () => friendly({ message: `The table "${table}" is still listed after "OK".`, hint: 'Read the messages of the page: the server may have refused the drop.' }));
});

// ---------------------------------------------------------------------------
// User accounts
// ---------------------------------------------------------------------------

/** The rows of the "User accounts overview": [{ user, host, global, grant }]. */
async function accountRows(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('#userRightsTable tbody tr')].map((tr) => {
    const cells = [...tr.querySelectorAll('td')].map((td) => td.textContent.replace(/\s+/g, ' ').trim());
    return { user: cells[1], host: cells[2], password: cells[3], global: cells[4], grant: cells[6] };
  }));
}

/** Open the "User accounts" page of the server (its tab on the start page); returns its rows. */
async function openAccounts(world) {
  await open(world, appUrl(world));
  await openTab(world, 'User accounts');
  return eventually(world, () => accountRows(world), (rows) => rows.length > 0, () => friendly({ message: 'The "User accounts overview" lists no account.', hint: 'Only an account that may manage accounts sees the list.' }));
}

/**
 * The "User accounts overview" of the server lists (or does not list) a
 * database account by its name. Opens the page from the start page.
 *
 * Example #1: Then the user accounts should list "editor"
 * Example #2: Then the user accounts should list "viewer"
 * Example #3: And the user accounts should not list "webship_test_nobody"
 * Example #4: Then the user accounts should list "administrator"
 * Example #5: And the user accounts should not list "guest"
 */
Then(/^the user accounts should( not)* list "([^"]*)"$/, async function (notCase, user) {
  const rows = await openAccounts(this);
  const has = rows.some((r) => r.user === user);
  if (has === Boolean(notCase)) {
    throw friendly({ message: notCase ? `Expected the user accounts not to list "${user}", but they do.` : `Expected the user accounts to list "${user}". They list: ${listed(rows.map((r) => r.user))}.`, hint: 'The overview lists every account of the server by name and host.' });
  }
});

/**
 * The global privileges of an account, as the overview shows them ("USAGE"
 * for none, "ALL PRIVILEGES", or a list).
 *
 * Example #1: Then the account "viewer" should have the global privileges "USAGE"
 * Example #2: Then the account "administrator" should have the global privileges "ALL PRIVILEGES"
 * Example #3: And the account "editor" should have the global privileges "USAGE"
 * Example #4: Then the account "viewer" should have the global privileges "USAGE"
 * Example #5: And the account "administrator" should have the global privileges "ALL PRIVILEGES"
 */
Then(/^the account "([^"]*)" should have the global privileges "([^"]*)"$/, async function (user, privileges) {
  const rows = (await accountRows(this)).length ? await accountRows(this) : await openAccounts(this);
  const row = rows.find((r) => r.user === user);
  if (!row) throw friendly({ message: `The user accounts list no "${user}".`, hint: 'The overview lists every account of the server.' });
  if (clean(row.global) !== clean(privileges)) {
    throw friendly({ message: `Expected "${user}" to have the global privileges "${privileges}", the overview says "${row.global}".`, hint: 'The "Global privileges" column of the overview.' });
  }
});

/**
 * The privileges of an account on one database: "Edit privileges" in its
 * row, the "Database" part, the row of the database.
 *
 * Example #1: Then the account "viewer" should have the privileges "SELECT, SHOW VIEW" on the "webship_shop" database
 * Example #2: Then the account "editor" should have the privileges "ALL PRIVILEGES" on the "webship_shop" database
 * Example #3: And the account "viewer" should have the privileges "SELECT, SHOW VIEW" on the "webship_shop" database
 * Example #4: Then the account "editor" should have the privileges "ALL PRIVILEGES" on the "webship_shop" database
 * Example #5: And the account "viewer" should have no privileges on the "webship_library" database
 */
Then(/^the account "([^"]*)" should have (?:the privileges "([^"]*)"|no privileges) on the "([^"]*)" database$/, async function (user, privileges, db) {
  const page = this.page;
  if (!(await page.locator('#userRightsTable').count())) await openAccounts(this);
  const row = page.locator('#userRightsTable tbody tr').filter({ has: page.locator('a.edit_user_anchor', { hasText: new RegExp(`^\\s*${user}\\s*$`) }) }).first();
  if (!(await row.count())) throw friendly({ message: `The user accounts list no "${user}".`, hint: 'The overview lists every account of the server.' });
  await row.locator('a.edit_user_anchor').last().click();
  await settle(this);
  const part = page.locator('#page_content a.nav-link', { hasText: /^\s*Database\s*$/ }).first();
  if (await part.count()) { await part.click(); await settle(this); }
  const found = await eventually(this, () => page.evaluate((d) => {
    const tr = [...document.querySelectorAll('#page_content table tbody tr')].find((r) => r.cells[0] && r.cells[0].textContent.trim() === d);
    return tr ? tr.cells[1].textContent.replace(/\s+/g, ' ').trim() : '';
  }, db), (t) => privileges === undefined || t, (t) => t, 5000).catch((t) => (typeof t === 'string' ? t : ''));
  const want = privileges === undefined ? [] : splitList(privileges).map((p) => p.toUpperCase());
  const have = splitList(found).map((p) => p.toUpperCase());
  if (want.join(',') !== have.join(',')) {
    throw friendly({
      message: privileges === undefined ? `Expected "${user}" to have no privileges on "${db}", found "${found}".` : `Expected "${user}" to have the privileges "${privileges}" on "${db}", found ${found ? `"${found}"` : 'no row for that database'}.`,
      hint: '"Edit privileges" of the account, then its "Database" part, lists the database-specific privileges.',
    });
  }
});

/**
 * Open the "Change password" dialog of the start page, type a password and a
 * different one into "Re-type", and press "Go": the page refuses with a
 * message box and changes nothing. The dialog is closed after.
 *
 * Example #1: When I try to change my password to "New-pass-1" retyped as "New-pass-2"
 * Example #2: When we try to change my password to "abc12345" retyped as "abc99999"
 * Example #3: And I try to change my password to "" retyped as ""
 * Example #4: When I try to change my password to "Same-1" retyped as "Other-1"
 * Example #5: Given I try to change my password to "x" retyped as "y"
 */
When(/^(I |we )*try to change my password to "([^"]*)" retyped as "([^"]*)"$/, async function (pronounCase, first, second) {
  const page = this.page;
  await open(this, appUrl(this));
  const anchor = page.locator('#change_password_anchor');
  if (!(await anchor.count())) throw friendly({ message: 'No "Change password" link on the start page.', hint: 'The link sits in the "General settings" box of the start page of an account logged in.' });
  await anchor.click();
  const dialog = page.locator('.ui-dialog:visible').filter({ has: page.locator('input[name="pma_pw"]') }).first();
  await dialog.waitFor({ state: 'visible', timeout: budget(this) });
  await dialog.locator('input[name="pma_pw"]').fill(first);
  await dialog.locator('input[name="pma_pw2"]').fill(second);
  this.__dbPasswordRefusal = null;
  const onDialog = async (d) => { this.__dbPasswordRefusal = d.message(); await d.accept().catch(() => {}); };
  page.once('dialog', onDialog);
  await dialog.locator('.ui-dialog-buttonset button', { hasText: /^\s*Go\s*$/ }).click();
  await eventually(this, async () => this.__dbPasswordRefusal, Boolean, () => null, 3000).catch(() => {});
  page.off('dialog', onDialog);
  if (await dialog.isVisible()) await dialog.locator('.ui-dialog-buttonset button', { hasText: /^\s*Cancel\s*$/ }).click();
});

/**
 * The password change was refused with a message that holds the text, and
 * nothing was changed.
 *
 * Example #1: Then the password change should be refused with "The passwords aren't the same!"
 * Example #2: Then the password change should be refused with "The password is empty!"
 * Example #3: And the password change should be refused with "aren't the same"
 * Example #4: Then the password change should be refused with "The passwords aren't the same!"
 * Example #5: And the password change should be refused with "empty"
 */
Then(/^the password change should be refused with "([^"]*)"$/, async function (text) {
  const said = this.__dbPasswordRefusal;
  if (!said || !clean(said).includes(clean(text))) {
    throw friendly({ message: `Expected the password change to be refused with "${text}", ${said ? `it said "${said}"` : 'it showed no refusal'}.`, hint: 'The "Change password" dialog checks both fields before it sends anything and answers with a message box.' });
  }
});
