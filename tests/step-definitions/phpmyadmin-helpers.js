'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions and no hooks. It holds the
// plumbing the steps use and that a project can require for its own steps: the
// wait budget, the users registry, the cookie login form, the page's own
// "still loading" signal, the menu of tabs, the result grid of a query, the
// messages, the confirmation dialog and the code editor of the SQL box.
//
// The web database manager is a set of server pages that it swaps in place:
// a click on a tab or a link fetches the next page in the background and puts
// it in the page (the page's own `AJAX.active` flag is true meanwhile), and a
// query sent from the SQL box puts its result under the box. A step waits on
// those signals and on what the person waits on (a message, a result grid, a
// dialog), never on a sleep.
//
// Everything builds on webship-js's own helpers (`friendly`) so the steps fail
// the way the core webship-js steps do.

const { friendly } = require('webship-js/tests/step-definitions/webship');

/** The per-assertion wait budget: `minWaitTime.page` from cucumber.js, at least 15 seconds. */
function budget(world) {
  return Math.max((world && world.minWaitTime && world.minWaitTime.page) || 0, 15000);
}

/** White space collapsed and trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
}

/** A list for an error message: `"a", "b", "c"` or `(none)`. */
function listed(values) {
  const items = [...new Set((values || []).map(clean).filter(Boolean))];
  return items.length ? items.map((item) => `"${item}"`).join(', ') : '(none)';
}

/** A comma-separated list of a step ("id, name, email") as an array. */
function splitList(text) {
  return String(text || '').split(',').map(clean).filter(Boolean);
}

/** The site root without a trailing slash. */
function siteRoot(world) {
  return String(world.launchUrl || (world.parameters && world.parameters.launchUrl) || '').replace(/\/+$/, '');
}

/** An address of the application: `appUrl(world, 'route=/server/databases')`. */
function appUrl(world, query) {
  return `${siteRoot(world)}/index.php${query ? `?${String(query).replace(/^\?/, '')}` : ''}`;
}

/**
 * Wait until `read()` gives a value `check()` accepts, and return it; fail with
 * `explain(lastValue)` (a friendly error) when the budget runs out.
 */
async function eventually(world, read, check, explain, timeout) {
  const deadline = Date.now() + (timeout || budget(world));
  let value;
  for (;;) {
    try {
      value = await read();
      if (check(value)) return value;
    } catch (e) {
      value = { error: e };
    }
    if (Date.now() > deadline) throw explain(value);
    await world.page.waitForTimeout(150);
  }
}

/**
 * Wait until the page has finished what it was doing: loaded, its script ready,
 * no page swap running (`AJAX.active`), no "Loading" notice shown. A login page
 * (no script state) counts as settled once it has loaded.
 */
async function settle(world) {
  const page = world.page;
  await page.waitForLoadState('load', { timeout: budget(world) }).catch(() => {});
  await page.waitForFunction(() => {
    if (document.querySelector('#login_form')) return true;
    if (!window.AJAX) return false;
    if (window.AJAX.active) return false;
    return ![...document.querySelectorAll('.ajax_notification')].some((n) => n.offsetParent && /Loading|Processing request/i.test(n.textContent));
  }, null, { timeout: budget(world) * 2 }).catch(() => {});
}

/** Open an address of the application and wait for it to settle; returns the answer of the page. */
async function open(world, url) {
  let response = null;
  for (let attempt = 0; ; attempt += 1) {
    try {
      response = await world.page.goto(url, { waitUntil: 'domcontentloaded', timeout: budget(world) * 2 });
      break;
    } catch (err) {
      if (attempt > 0 || !/ERR_NETWORK_CHANGED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET/.test(String(err && err.message))) {
        if (/ERR_CONNECTION_REFUSED/.test(String(err && err.message))) {
          throw friendly({ message: `Could not reach "${url}".`, hint: 'Is the site running (ddev start in its folder)? Check LAUNCH_URL.' });
        }
        throw err;
      }
      await world.page.waitForTimeout(1000);
    }
  }
  await settle(world);
  return response;
}

/**
 * Watch the messages the page shows for a moment only (the notices at the top
 * of the page that fade away) from now on; `messagesSeen(world)` reads them.
 */
async function watchMessages(world) {
  await world.page.evaluate(() => {
    window.__webshipMessages = [];
    if (window.__webshipObserver) window.__webshipObserver.disconnect();
    const note = () => {
      document.querySelectorAll('.ajax_notification').forEach((n) => {
        const text = n.textContent.replace(/\s+/g, ' ').trim();
        if (text && !window.__webshipMessages.includes(text)) window.__webshipMessages.push(text);
      });
    };
    window.__webshipObserver = new MutationObserver(note);
    window.__webshipObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}

/** The messages of the page, by kind: `success`, `error`, `notice`, with the passing notices seen since `watchMessages`. */
async function messages(world) {
  return world.page.evaluate(() => {
    const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
    const shown = (el) => !!(el.offsetParent || el.getClientRects().length);
    const boxes = [...document.querySelectorAll('#page_content .alert, #pma_errors .alert, #login_form ~ .alert, .container .alert, .ajax_notification .alert')].filter(shown);
    const kind = (el) => (el.classList.contains('alert-success') ? 'success' : el.classList.contains('alert-danger') ? 'error' : 'notice');
    const out = { success: [], error: [], notice: [] };
    for (const box of boxes) { const t = text(box); if (t && !out[kind(box)].includes(t)) out[kind(box)].push(t); }
    for (const t of window.__webshipMessages || []) {
      if (/Loading|Processing request/i.test(t)) continue;
      if (!out.success.includes(t) && !out.error.includes(t)) out.notice.push(t);
    }
    return out;
  });
}

// ---------------------------------------------------------------------------
// Accounts and the login form
// ---------------------------------------------------------------------------

/** An account of the users registry (`worldParameters.users`), by its handle. */
function resolveUser(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const entry = users[handle];
  if (!entry) {
    throw friendly({
      message: `The user "${handle}" is not in the users registry. Known users: ${Object.keys(users).join(', ') || '(none)'}.`,
      hint: `Add it to worldParameters.users in cucumber.js: users: { ${handle}: { username: '${handle}', password: process.env.CMS_${String(handle).toUpperCase()}_PASSWORD } }. The account itself is a database account made by the build of the site, never by a feature.`,
    });
  }
  if (!entry.username || !entry.password) {
    throw friendly({
      message: `The user "${handle}" has no ${entry.password ? 'user name' : 'password'} in the users registry.`,
      hint: `Set worldParameters.users.${handle}.username and .password in cucumber.js.`,
    });
  }
  return { handle, username: entry.username, password: entry.password };
}

const LOGIN_HINT = 'The login form is on the start page: the fields "Username:" (#input_username) and "Password:" (#input_password) and the "Log in" button (#input_go). Check LAUNCH_URL, and that the site logs in with the cookie form (auth_type cookie).';

/** True when the page shows the login form. */
async function onLoginForm(world) {
  return world.page.evaluate(() => !!document.querySelector('#login_form'));
}

/** The refusal of the login page (its red boxes), or ''. */
async function loginError(world) {
  return world.page.evaluate(() => {
    const boxes = [...document.querySelectorAll('#pma_errors .alert-danger, .alert-danger')]
      .filter((el) => (el.offsetParent || el.getClientRects().length) && !el.closest('#js-https-mismatch'));
    return [...new Set(boxes.map((el) => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean))].join(' ');
  });
}

/**
 * The account the server page names ("User: editor@10.0.0.2" in the Database
 * server box of the start page), or '' on the login form. Opens the start page.
 */
async function signedInAs(world) {
  await open(world, appUrl(world));
  if (await onLoginForm(world)) return '';
  return world.page.evaluate(() => {
    const item = [...document.querySelectorAll('li, .list-group-item')].find((li) => /^\s*User:\s*/.test(li.textContent));
    return item ? item.textContent.replace(/^\s*User:\s*/, '').replace(/@.*$/s, '').trim() : '';
  });
}

/** Send the login form; returns the refusal of the page ('' when the server page opened). */
async function submitLogin(world, { username, password }) {
  const page = world.page;
  await open(world, appUrl(world));
  if (!(await onLoginForm(world))) {
    await logOut(world);
  }
  const form = page.locator('#login_form');
  await form.waitFor({ state: 'visible', timeout: budget(world) }).catch(() => {
    throw friendly({ message: `No login form at ${page.url()}.`, hint: LOGIN_HINT });
  });
  await form.locator('#input_username').fill(username);
  await form.locator('#input_password').fill(password);
  await Promise.all([
    page.waitForLoadState('load', { timeout: budget(world) }),
    form.locator('#input_go').click(),
  ]);
  await page.waitForSelector('#server-breadcrumb, #pma_errors .alert-danger, #login_form', { timeout: budget(world) }).catch(() => {});
  await settle(world);
  if (await page.locator('#server-breadcrumb').count()) return '';
  return (await loginError(world)) || 'the login form came back';
}

/** Log in as an account of the users registry through the login form; ends on the start page of the server. */
async function logInAs(world, handle) {
  const user = resolveUser(world, handle);
  const refusal = await submitLogin(world, user);
  if (refusal) {
    throw friendly({
      message: `Could not log in as "${handle}" (${user.username}): ${refusal}`,
      hint: 'The account is made by the build of the site (its build script, or the Webship Workspace\'s builder with --add-users). Check its password in worldParameters.users (CMS_<HANDLE>_PASSWORD).',
    });
  }
  world.__dbAccount = handle;
}

/** Log out with the "Log out" link of the navigation panel; ends on the login form. */
async function logOut(world) {
  const page = world.page;
  const link = page.locator('#navipanellinks a.logout, #leftframelinks a.logout').first();
  if (!(await link.count())) {
    if (await onLoginForm(world)) return;
    throw friendly({ message: `No "Log out" link on ${page.url()}.`, hint: 'The link is the door icon at the top of the navigation panel (a.logout). Is an account logged in?' });
  }
  await Promise.all([page.waitForLoadState('load', { timeout: budget(world) }), link.click()]);
  await page.waitForSelector('#login_form', { timeout: budget(world) }).catch(() => {
    throw friendly({ message: `After "Log out" the login form did not show (at ${page.url()}).`, hint: LOGIN_HINT });
  });
  world.__dbAccount = null;
}

// ---------------------------------------------------------------------------
// Tabs, the navigation panel, the breadcrumb
// ---------------------------------------------------------------------------

/** The names of the tabs of the menu at the top of the page (the ones under "More" too). */
async function tabNames(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('#topmenu a.nav-link, #topmenu .dropdown-item')]
    .map((a) => a.textContent.replace(/\(current\)/, '').replace(/\s+/g, ' ').trim()).filter((t) => t && t !== 'More'));
}

/** Click a tab of the menu by its name, opening "More" first when the tab sits there; waits for the page. */
async function openTab(world, name) {
  const page = world.page;
  const wanted = clean(name);
  const found = await page.evaluate((wanted) => {
    const links = [...document.querySelectorAll('#topmenu a.nav-link, #topmenu .dropdown-item')];
    const link = links.find((a) => a.textContent.replace(/\(current\)/, '').replace(/\s+/g, ' ').trim() === wanted);
    if (!link) return null;
    link.setAttribute('data-webship-tab', wanted);
    return link.classList.contains('dropdown-item') ? 'more' : 'tab';
  }, wanted);
  if (!found) {
    throw friendly({ message: `No "${wanted}" tab on ${page.url()}. Tabs: ${listed(await tabNames(world))}.`, hint: 'The tabs depend on the page (server, database or table) and on the privileges of the account.' });
  }
  if (found === 'more') {
    const more = page.locator('#topmenu li.dropdown > a.dropdown-toggle').first();
    if (await more.isVisible()) await more.click();
  }
  await page.locator(`#topmenu [data-webship-tab="${wanted.replace(/"/g, '\\"')}"]`).first().click();
  await page.waitForTimeout(50);
  await settle(world);
}

/** The breadcrumb at the top of the page: { server, database, table }. */
async function breadcrumb(world) {
  return world.page.evaluate(() => {
    const out = { server: '', database: '', table: '' };
    document.querySelectorAll('#server-breadcrumb .breadcrumb-item a').forEach((a) => {
      const t = a.textContent.replace(/\s+/g, ' ').trim();
      const m = t.match(/^(Server|Database|Table|View):\s*(.*)$/);
      if (m) out[m[1] === 'View' ? 'table' : m[1].toLowerCase()] = m[2].trim();
    });
    return out;
  });
}

/** Open a database by its name in the navigation panel; waits for its structure page. */
async function openDatabase(world, db) {
  const page = world.page;
  await settle(world);
  const link = page.locator('#pma_navigation_tree a.hover_show_full', { hasText: new RegExp(`^\\s*${db.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }).first();
  if (!(await link.count())) {
    const names = await page.evaluate(() => [...document.querySelectorAll('#pma_navigation_tree li.database a.hover_show_full')].map((a) => a.textContent.trim()));
    throw friendly({ message: `The navigation panel lists no database "${db}". It lists: ${listed(names)}.`, hint: 'The panel lists the databases the account may see. Is the account logged in, and does it hold a privilege on that database?' });
  }
  await link.scrollIntoViewIfNeeded().catch(() => {});
  // The tree's own box can lie over a link far down the list; the link takes the click all the same.
  await link.click({ timeout: 3000 }).catch(() => link.evaluate((a) => a.click()));
  await eventually(world, () => breadcrumb(world), (b) => b.database === db && !b.table, () => friendly({ message: `The database "${db}" did not open (at ${page.url()}).`, hint: 'Its structure page names it in the breadcrumb ("Database: ...").' }));
  await settle(world);
}

/** Open a table of a database by its name, from the database's structure page; waits for its rows. */
async function openTable(world, db, table) {
  const page = world.page;
  const bc = await breadcrumb(world).catch(() => ({}));
  const onList = await page.locator('table.data tbody tr[id^="row_tbl_"]').count();
  if (bc.database !== db || bc.table || !onList) await openDatabase(world, db);
  const link = page.locator('#structureTable tbody th a, table.data tbody th a').filter({ hasText: new RegExp(`^\\s*${table.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }).first();
  if (!(await link.count())) {
    const names = await tableNames(world);
    throw friendly({ message: `The database "${db}" has no table "${table}". Tables: ${listed(names)}.`, hint: 'The structure page of the database lists its tables and views.' });
  }
  await link.click();
  await eventually(world, () => breadcrumb(world), (b) => b.table === table, () => friendly({ message: `The table "${table}" did not open (at ${page.url()}).`, hint: 'A table\'s page names it in the breadcrumb ("Table: ...").' }));
  await settle(world);
}

/** The tables and views the structure page of a database lists. */
async function tableNames(world) {
  return world.page.evaluate(() => [...document.querySelectorAll('#structureTable tbody th a, table.data tbody tr[id^="row_tbl_"] th a')].map((a) => a.textContent.trim()));
}

// ---------------------------------------------------------------------------
// The result grid of a query (Browse, a SELECT, a search)
// ---------------------------------------------------------------------------

/** The result grid: its column names and its rows (each a map of column to cell text). */
async function resultGrid(world) {
  return world.page.evaluate(() => {
    const table = document.querySelector('table.table_results');
    if (!table) return null;
    const heads = [...table.querySelectorAll('thead tr:first-child th')];
    // The data columns are the headings with a column name (the action columns have none).
    const columns = heads.map((th) => {
      const a = th.querySelector('a.sortlink, a');
      const name = th.getAttribute('data-column') || (a ? a.textContent : th.textContent);
      return name.replace(/\s+/g, ' ').trim();
    });
    const rows = [...table.querySelectorAll('tbody tr')].map((tr) => {
      const cells = [...tr.querySelectorAll('td.data')];
      const named = columns.filter((c, i) => heads[i].classList.contains('column_heading') || heads[i].hasAttribute('data-column'));
      const row = {};
      cells.forEach((td, i) => { row[named[i] || `#${i}`] = td.textContent.replace(/\s+/g, ' ').trim(); });
      return row;
    });
    const named = columns.filter((c, i) => heads[i].classList.contains('column_heading') || heads[i].hasAttribute('data-column'));
    return { columns: named.length ? named : columns.filter(Boolean), rows };
  });
}

/** The "Showing rows a - b (n total" line of a result: { first, last, total } or null. */
async function resultCounts(world) {
  const text = await world.page.evaluate(() => {
    const el = [...document.querySelectorAll('#page_content .alert-success, .sqlqueryresults .alert-success')].find((a) => /Showing rows/.test(a.textContent));
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const m = text.match(/Showing rows (\d+)\s*-\s*(\d+)\s*\(([\d,~]+) total/);
  return m ? { first: Number(m[1]), last: Number(m[2]), total: Number(m[3].replace(/[,~]/g, '')), text } : null;
}

/** Wait for a result grid (or an error) after an action that loads one. */
async function waitForResult(world, what) {
  await settle(world);
  return eventually(world, () => world.page.evaluate(() => !!document.querySelector('table.table_results') || !!document.querySelector('#page_content .alert-danger')), Boolean,
    () => friendly({ message: `No result grid after ${what} (at ${world.page.url()}).`, hint: 'The rows of a table, a SELECT or a search show in a grid (table.table_results) under a "Showing rows ..." line.' }));
}

/** The row of the result grid that holds a text in any cell (a locator), or a friendly error. */
async function rowWith(world, text) {
  const row = world.page.locator('table.table_results tbody tr').filter({ has: world.page.locator('td.data', { hasText: text }) }).first();
  if (!(await row.count())) {
    const grid = await resultGrid(world);
    const seen = grid ? grid.rows.slice(0, 10).map((r) => Object.values(r).join(' | ')) : [];
    throw friendly({ message: `No row of the results holds "${text}". First rows: ${listed(seen)}.`, hint: 'Is the right table open, and is the row on this page of the results (25 rows a page)?' });
  }
  return row;
}

// ---------------------------------------------------------------------------
// The confirmation dialog, the SQL box
// ---------------------------------------------------------------------------

/** The open confirmation dialog (a locator), or null. */
async function confirmDialog(world) {
  const dialog = world.page.locator('.ui-dialog:visible').filter({ has: world.page.locator('.ui-dialog-buttonset') }).last();
  return (await dialog.count()) ? dialog : null;
}

/** Wait for the confirmation dialog to open; returns it. */
async function waitForConfirm(world, what) {
  return eventually(world, () => confirmDialog(world), Boolean,
    () => friendly({ message: `No confirmation dialog opened after ${what}.`, hint: 'The page asks "Do you really want to execute ...?" in a dialog with "OK" and "Cancel" before it deletes or drops.' }));
}

/** Press a button of the open confirmation dialog ("OK" or "Cancel") and wait for the page. */
async function answerConfirm(world, label) {
  const dialog = await waitForConfirm(world, `"${label}"`);
  await dialog.locator('.ui-dialog-buttonset button', { hasText: new RegExp(`^\\s*${label}\\s*$`) }).first().click();
  await world.page.waitForTimeout(50);
  await settle(world);
}

/** Put a query into the SQL box of the page (its code editor, or the bare text area). */
async function typeQuery(world, query) {
  const page = world.page;
  await page.waitForSelector('#sqlquery', { state: 'attached', timeout: budget(world) }).catch(() => {
    throw friendly({ message: `No SQL box on ${page.url()}.`, hint: 'Open the "SQL" tab of the server, a database or a table first.' });
  });
  await page.evaluate((q) => {
    const box = document.querySelector('#sqlquery');
    const editor = box.parentElement.querySelector('.CodeMirror');
    if (editor && editor.CodeMirror) editor.CodeMirror.setValue(q); else box.value = q;
  }, query);
}

/**
 * Send the SQL box; waits for the answer of the server and for its result to show. A query that changes or removes
 * data (DELETE, DROP, TRUNCATE, ...) is first confirmed by the browser's own dialog: a scenario that means it says so
 * before, with webship-js's "Given I will accept the next dialog"; without it the dialog is dismissed and the step says
 * so.
 */
async function sendQuery(world) {
  const page = world.page;
  await watchMessages(world);
  let refused = null;
  const watcher = world._dialogHandler ? null : async (dialog) => {
    refused = dialog.message();
    await dialog.dismiss().catch(() => {});
  };
  if (watcher) page.once('dialog', watcher);
  const answer = page.waitForResponse((r) => r.request().method() === 'POST' && /route=\/import/.test(r.url()), { timeout: budget(world) * 2 });
  await page.locator('#button_submit_query').click();
  await Promise.race([answer, eventually(world, async () => refused, Boolean, () => null, budget(world) * 2).catch(() => {})]).catch(() => {});
  if (watcher) page.off('dialog', watcher);
  if (refused) {
    answer.catch(() => {});
    throw friendly({
      message: `The page asked to confirm the query ("${refused}"), and the step did not.`,
      hint: 'Write "Given I will accept the next dialog" (webship-js) before a query that changes or removes data.',
    });
  }
  await answer;
  await settle(world);
  await eventually(world, () => page.evaluate(() => !!document.querySelector('#sqlqueryresultsouter .alert, #sqlqueryresultsouter table.table_results, #page_content .alert-danger, #page_content .alert-success')), Boolean,
    () => friendly({ message: 'The query was sent, but no result or message showed under the SQL box.', hint: 'The answer of a query shows under the box (#sqlqueryresultsouter).' }));
}

module.exports = {
  budget,
  clean,
  listed,
  splitList,
  siteRoot,
  appUrl,
  eventually,
  settle,
  open,
  watchMessages,
  messages,
  resolveUser,
  LOGIN_HINT,
  onLoginForm,
  loginError,
  signedInAs,
  submitLogin,
  logInAs,
  logOut,
  tabNames,
  openTab,
  breadcrumb,
  openDatabase,
  openTable,
  tableNames,
  resultGrid,
  resultCounts,
  waitForResult,
  rowWith,
  confirmDialog,
  waitForConfirm,
  answerConfirm,
  typeQuery,
  sendQuery,
};
