'use strict';

// Finding the way: the start page of the server, the databases in the
// navigation panel and on the "Databases" page, a database's tables, a table,
// the tabs at the top of the page (the ones under "More" too) and the
// breadcrumb. Also the structure of a table: its columns, their types and its
// indexes.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  clean,
  listed,
  splitList,
  appUrl,
  open,
  settle,
  eventually,
  tabNames,
  openTab,
  breadcrumb,
  openDatabase,
  openTable,
  tableNames,
} = require('./phpmyadmin-helpers');

/**
 * Go to the start page of the server, with the "Server: ..." link of the
 * breadcrumb (or the address of the site when the page has none).
 *
 * Example #1: When I go to the server start page
 * Example #2: When we go to the server start page
 * Example #3: And I go to the server start page
 * Example #4: Given I go to the server start page
 * Example #5: Then I go to the server start page
 */
When(/^(I |we )*go to the server start page$/, async function (_unused1) {
  const link = this.page.locator('#server-breadcrumb .breadcrumb-item a').first();
  if (await link.count()) {
    await link.click();
    await eventually(this, () => breadcrumb(this), (b) => !b.database, () => friendly({ message: 'The start page of the server did not open.', hint: 'The first link of the breadcrumb ("Server: ...") opens it.' }));
    await settle(this);
  } else {
    await open(this, appUrl(this));
  }
});

/**
 * Open a database by its name in the navigation panel on the left; its
 * structure page opens (the list of its tables).
 *
 * Example #1: When I open the "webship_shop" database
 * Example #2: When we open the "webship_library" database
 * Example #3: And I open the "webship_shop" database
 * Example #4: Given I open the "webship_shop" database
 * Example #5: When I open the "webship_library" database
 */
When(/^(I |we )*open the "([^"]*)" database$/, async function (pronounCase, db) {
  await openDatabase(this, db);
});

/**
 * Open a table of a database by their names: the database from the navigation
 * panel, the table from its structure page. The rows of the table show.
 *
 * Example #1: When I open the "products" table of the "webship_shop" database
 * Example #2: When we open the "customers" table of the "webship_shop" database
 * Example #3: And I open the "books" table of the "webship_library" database
 * Example #4: Given I open the "orders" table of the "webship_shop" database
 * Example #5: When I open the "stock_by_category" table of the "webship_shop" database
 */
When(/^(I |we )*open the "([^"]*)" table of the "([^"]*)" database$/, async function (pronounCase, table, db) {
  await openTable(this, db, table);
});

/**
 * Open a tab of the menu at the top of the page by its name ("SQL", "Insert",
 * "Export", "User accounts", ...); a tab under "More" is found there.
 *
 * Example #1: When I open the "SQL" tab
 * Example #2: When we open the "Structure" tab
 * Example #3: And I open the "Insert" tab
 * Example #4: When I open the "User accounts" tab
 * Example #5: Given I open the "Export" tab
 */
When(/^(I |we )*open the "([^"]*)" tab$/, async function (pronounCase, name) {
  await openTab(this, name);
});

/**
 * The menu at the top of the page has (or has not) a tab: the tabs follow the
 * privileges of the account ("User accounts" only for an account that may
 * manage them).
 *
 * Example #1: Then I should see the "User accounts" tab
 * Example #2: Then I should not see the "User accounts" tab
 * Example #3: And we should see the "SQL" tab
 * Example #4: Then I should see the "Insert" tab
 * Example #5: And I should not see the "Replication" tab
 */
Then(/^(I |we )*should( not)* see the "([^"]*)" tab$/, async function (pronounCase, notCase, name) {
  await settle(this);
  const names = await tabNames(this);
  const has = names.includes(clean(name));
  if (notCase && has) throw friendly({ message: `Expected no "${name}" tab on ${this.page.url()}, but the menu has it. Tabs: ${listed(names)}.`, hint: 'The tabs follow the privileges of the account logged in.' });
  if (!notCase && !has) throw friendly({ message: `Expected a "${name}" tab on ${this.page.url()}. Tabs: ${listed(names)}.`, hint: 'The tabs depend on the page (server, database or table) and on the privileges of the account.' });
});

/**
 * The tab of a name is the current one (the page it opens is shown).
 *
 * Example #1: Then the "SQL" tab should be the current one
 * Example #2: Then the "Structure" tab should be the current one
 * Example #3: And the "Browse" tab should be the current one
 * Example #4: Then the "Insert" tab should be the current one
 * Example #5: And the "User accounts" tab should be the current one
 */
Then(/^the "([^"]*)" tab should be the current one$/, async function (name) {
  const current = await eventually(this, () => this.page.evaluate(() => {
    const active = document.querySelector('#topmenu li.active > a.nav-link, #topmenu a.nav-link.active, #topmenu .dropdown-item.active');
    return active ? active.textContent.replace(/\(current\)/, '').replace(/\s+/g, ' ').trim() : '';
  }), (t) => t === clean(name), (t) => friendly({ message: `Expected the "${name}" tab to be the current one, found ${t && typeof t === 'string' ? `"${t}"` : 'none'}.`, hint: 'The current tab is marked in the menu at the top of the page (li.active, "(current)" for screen readers).' }), 5000);
  return current;
});

/**
 * The breadcrumb at the top of the page names a database, a table, or the
 * server.
 *
 * Example #1: Then the breadcrumb should name the database "webship_shop"
 * Example #2: Then the breadcrumb should name the table "products"
 * Example #3: And the breadcrumb should name the server "db"
 * Example #4: Then the breadcrumb should name the table "books"
 * Example #5: And the breadcrumb should name the database "webship_library"
 */
Then(/^the breadcrumb should name the (server|database|table) "([^"]*)"$/, async function (kind, name) {
  await eventually(this, () => breadcrumb(this), (b) => b[kind] === name, (b) => friendly({
    message: `Expected the breadcrumb to name the ${kind} "${name}", it names ${b && b[kind] ? `"${b[kind]}"` : `no ${kind}`} (server "${(b && b.server) || ''}", database "${(b && b.database) || ''}", table "${(b && b.table) || ''}").`,
    hint: 'The breadcrumb above the tabs reads "Server: ... » Database: ... » Table: ...".',
  }), 5000);
});

/**
 * The navigation panel on the left lists (or does not list) a database: it
 * lists the databases the account may see.
 *
 * Example #1: Then the navigation panel should list the "webship_shop" database
 * Example #2: Then the navigation panel should not list the "webship_library" database
 * Example #3: And the navigation panel should list the "webship_library" database
 * Example #4: Then the navigation panel should not list the "webship_archive" database
 * Example #5: And the navigation panel should list the "information_schema" database
 */
Then(/^the navigation panel should( not)* list the "([^"]*)" database$/, async function (notCase, db) {
  await settle(this);
  const read = () => this.page.evaluate(() => [...document.querySelectorAll('#pma_navigation_tree li.database a.hover_show_full')].map((a) => a.textContent.trim()));
  await eventually(this, read, (names) => names.includes(db) === !notCase, (names) => friendly({
    message: notCase ? `Expected the navigation panel not to list "${db}", but it does.` : `Expected the navigation panel to list "${db}". It lists: ${listed(Array.isArray(names) ? names : [])}.`,
    hint: 'The panel lists the databases the account holds a privilege on.',
  }), 5000);
});

/**
 * The "Databases" page of the server lists (or does not list) a database.
 * Opens the page.
 *
 * Example #1: Then the databases page should list "webship_shop"
 * Example #2: Then the databases page should not list "webship_library"
 * Example #3: And the databases page should list "webship_library"
 * Example #4: Then the databases page should not list "webship_archive"
 * Example #5: And the databases page should list "information_schema"
 */
Then(/^the databases page should( not)* list "([^"]*)"$/, async function (notCase, db) {
  await open(this, appUrl(this, 'route=/server/databases'));
  const names = await this.page.evaluate(() => [...document.querySelectorAll('#page_content table.data tbody tr, #page_content table tbody tr')]
    .map((tr) => (tr.querySelector('td.name a, td a') || tr).textContent.replace(/\s+/g, ' ').trim().split(' ')[0]).filter(Boolean));
  if (names.includes(db) === Boolean(notCase)) {
    throw friendly({ message: notCase ? `Expected the databases page not to list "${db}", but it does.` : `Expected the databases page to list "${db}". It lists: ${listed(names)}.`, hint: 'The "Databases" tab of the server lists the databases the account may see.' });
  }
});

/**
 * The structure page of a database lists its tables and views (the given ones
 * at least).
 *
 * Example #1: Then the database should have the tables "customers, orders, products"
 * Example #2: Then the database should have the tables "books"
 * Example #3: And the database should have the tables "stock_by_category"
 * Example #4: Then the database should not have the table "webship_test_import"
 * Example #5: And the database should have the table "customers"
 */
Then(/^the database should( not)* have the tables? "([^"]*)"$/, async function (notCase, list) {
  const wanted = splitList(list);
  const names = await eventually(this, () => tableNames(this), (n) => wanted.every((t) => n.includes(t) === !notCase), (n) => n, 5000).catch((n) => n);
  const wrong = wanted.filter((t) => (Array.isArray(names) ? names : []).includes(t) === Boolean(notCase));
  if (wrong.length) {
    throw friendly({ message: notCase ? `Expected the database not to have ${listed(wrong)}, but it has.` : `Expected the database to have ${listed(wrong)}. Its tables: ${listed(Array.isArray(names) ? names : [])}.`, hint: 'Open the database first ("When I open the \\"...\\" database"); its structure page lists the tables.' });
  }
});

/**
 * The structure page of a database gives a table a number of rows (its
 * "Rows" column).
 *
 * Example #1: Then the table "products" should hold 30 rows
 * Example #2: Then the table "customers" should hold 12 rows
 * Example #3: And the table "orders" should hold 8 rows
 * Example #4: Then the table "books" should hold 5 rows
 * Example #5: And the table "customers" should hold 12 rows
 */
Then(/^the table "([^"]*)" should hold (\d+) rows?$/, async function (table, count) {
  const read = () => this.page.evaluate((t) => {
    const cell = document.querySelector(`#page_content td.tbl_rows[data-table="${t}"]`);
    return cell ? cell.textContent.replace(/[\s,~]/g, '') : null;
  }, table);
  await eventually(this, read, (n) => n === String(count), (n) => friendly({
    message: n === null || typeof n !== 'string' ? `The structure page lists no table "${table}" with a row count.` : `Expected the table "${table}" to hold ${count} rows, the structure page says ${n}.`,
    hint: 'Open the database first; its structure page gives each table its rows in the "Rows" column.',
  }), 5000);
});

/**
 * The structure of the table open: its columns, by name, in their order.
 *
 * Example #1: Then the table should have the columns "id, customer_id, product_id, quantity, ordered_at"
 * Example #2: Then the table should have the columns "id, name, email, city, created_at"
 * Example #3: And the table should have the columns "id, sku, name, category, price, stock"
 * Example #4: Then the table should have the columns "id, title, author, published"
 * Example #5: And the table should have the columns "id, label"
 */
Then(/^the table should have the columns "([^"]*)"$/, async function (list) {
  const wanted = splitList(list);
  const read = async () => {
    if (!(await this.page.locator('#tablestructure').count())) await openTab(this, 'Structure');
    return this.page.evaluate(() => {
      const nameAt = [...document.querySelectorAll('#tablestructure thead th')].map((th) => th.textContent.replace(/\s+/g, ' ').trim()).indexOf('Name');
      return [...document.querySelectorAll('#tablestructure tbody tr')].map((tr) => {
        const cell = tr.cells[nameAt];
        return cell ? cell.textContent.replace(/\s+/g, ' ').trim().split(' ')[0] : '';
      }).filter(Boolean);
    });
  };
  const names = await read();
  if (names.join(',') !== wanted.join(',')) {
    throw friendly({ message: `Expected the columns ${listed(wanted)}, the structure shows ${listed(names)}.`, hint: 'The "Structure" tab of a table lists its columns in their order.' });
  }
});

/**
 * A column of the table open has a type, as the "Structure" tab shows it
 * ("int(10)", "varchar(100)", "decimal(8,2)", "date", "enum(...)").
 *
 * Example #1: Then the "price" column should be of the type "decimal(8,2)"
 * Example #2: Then the "name" column should be of the type "varchar(100)"
 * Example #3: And the "created_at" column should be of the type "date"
 * Example #4: Then the "quantity" column should be of the type "int"
 * Example #5: And the "id" column should be of the type "int(10)"
 */
Then(/^the "([^"]*)" column should be of the type "([^"]*)"$/, async function (column, type) {
  if (!(await this.page.locator('#tablestructure').count())) await openTab(this, 'Structure');
  const found = await this.page.evaluate((c) => {
    // The cells by the headings of the structure: "Name" and "Type".
    const heads = [...document.querySelectorAll('#tablestructure thead th')].map((th) => th.textContent.replace(/\s+/g, ' ').trim());
    const nameAt = heads.indexOf('Name');
    const typeAt = heads.indexOf('Type');
    const tr = [...document.querySelectorAll('#tablestructure tbody tr')].find((r) => r.cells[nameAt] && r.cells[nameAt].textContent.replace(/\s+/g, ' ').trim().split(' ')[0] === c);
    if (!tr) return null;
    return tr.cells[typeAt] ? tr.cells[typeAt].textContent.replace(/\s+/g, ' ').trim() : '';
  }, column);
  if (found === null) throw friendly({ message: `The structure of the table has no column "${column}".`, hint: 'Open the table first, then its "Structure" tab.' });
  if (!found.toLowerCase().startsWith(clean(type).toLowerCase())) {
    throw friendly({ message: `Expected the column "${column}" to be of the type "${type}", the structure says "${found}".`, hint: 'The type as the "Type" column of the structure shows it, without UNSIGNED and the like.' });
  }
});

/**
 * The table open has an index of a name (its "Indexes" list).
 *
 * Example #1: Then the table should have the index "PRIMARY"
 * Example #2: Then the table should have the index "customer_id"
 * Example #3: And the table should have the index "email"
 * Example #4: Then the table should have the index "sku"
 * Example #5: And the table should not have the index "city"
 */
Then(/^the table should( not)* have the index "([^"]*)"$/, async function (notCase, name) {
  if (!(await this.page.locator('#tablestructure').count())) await openTab(this, 'Structure');
  const names = await this.page.evaluate(() => [...document.querySelectorAll('#table_index tbody tr')].map((tr) => {
    const cell = [...tr.querySelectorAll('th, td')].find((td) => !/Edit|Rename|Drop/.test(td.textContent) && td.textContent.trim());
    return cell ? cell.textContent.replace(/\s+/g, ' ').trim() : '';
  }).filter(Boolean));
  if (names.includes(name) === Boolean(notCase)) {
    throw friendly({ message: notCase ? `Expected no index "${name}", but the table has it.` : `Expected an index "${name}". The indexes: ${listed(names)}.`, hint: 'The "Structure" tab lists the indexes of a table under "Indexes".' });
  }
});
