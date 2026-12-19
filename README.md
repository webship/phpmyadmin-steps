<p align="center"><img src="https://raw.githubusercontent.com/webship/phpmyadmin-steps/2.0.x/assets/logo.svg" alt="phpMyAdmin logo" width="160"></p>

# phpmyadmin-steps

[![Test](https://github.com/webship/phpmyadmin-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/phpmyadmin-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/phpmyadmin-steps) · [GitHub](https://github.com/webship/phpmyadmin-steps) · [Issues](https://github.com/webship/phpmyadmin-steps/issues) · [Changelog](https://github.com/webship/phpmyadmin-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing phpMyAdmin 5.2, the web database manager of most shared hosts and of many
development stacks, with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built
on Playwright and Cucumber-js. The pack covers what the manager gives every database server it opens:

- **the session**: the cookie login form and the server's refusal, who is logged in, logging out, the language of the
  login page;
- **finding the way**: the databases of the navigation panel and of the "Databases" page (they follow the privileges of
  the account), a database's tables and their rows, a table, the tabs at the top (the ones under "More" too), the
  breadcrumb, and a table's structure (columns, types, indexes);
- **browsing rows**: the result grid (its columns, a row, a cell, the "Showing rows … total" line), sorting by a column
  both ways, the pages of rows, the "Search this table" box and the "Search" tab;
- **running SQL**: the SQL box of the server, a database or a table, the rows a query reads, the server's own refusal
  with its error number (a mistake, a privilege the account lacks);
- **rows**: inserting a row with the "Insert" form, editing it, deleting it (and the confirmation, answered "OK" or
  "Cancel");
- **export and import**: a table or a database exported in a format of the "Format" list (the file downloaded is read),
  a file imported, the table it made dropped;
- **user accounts**: the overview, an account's global privileges and its privileges on a database, the refusal for an
  account that may not manage accounts, and the refusals of the "Change password" dialog.

Each step waits for what a person waits for: the page the manager swaps in place (its own "still loading" flag), the
answer under the SQL box, the grid, a message, the confirmation dialog, the download. No step waits on the clock.

No step phrase names the manager or the database server: a scenario reads
`When I run the SQL query "SELECT name, city FROM customers"` and
`Then the account "viewer" should have the privileges "SELECT, SHOW VIEW" on the "webship_shop" database`.

phpMyAdmin is under the GPL-2.0 licence. The pack's test data ([`site/sql/test-data.sql`](site/sql/test-data.sql)) is
made up: two databases (a small shop and a small library) and three database accounts.

CI builds that site with [DDEV](https://ddev.com) on the runner, on MariaDB and on MySQL, runs the whole suite against
it twice on every push and pull request (Node.js 24 and 26), checks after each run that the data is what it was (rows
and checksums), then runs the assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Every scenario starts by logging in to the database server, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in as an account of the users registry, by its handle, through the login form; ends on the server's start page |
| `When I log in as "viewer" with the login form` | The same, written as the person does it |
| `When I log in with the username "viewer" and the password "…"` | Sends the login form as typed and asserts nothing: for scenarios about the login itself |
| `Then the login should be refused with "Access denied for user 'viewer'"` | The refusal above the login form (the server's own answer) |
| `Given I am an anonymous user` | webship-js's own: the browser forgets its session |
| `Then I should be logged in as "editor"` / `Then I should be logged in` / `should not be logged in` | The start page names the account ("User: editor@…") or shows the login form |
| `When I log out` | "Log out" at the top of the navigation panel |
| `Then I should see the login form` / `should not see` | The login form |

```gherkin
Scenario: An editor logs in and out
  Given I am an anonymous user
  When I log in as "editor" with the login form
  Then I should be logged in as "editor"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, openssl, and Node.js 24 or later with npm. The
site runs in one DDEV project (a web and a database container, about 400 MB of memory together).

**1. The site.** Either way makes the same site: phpMyAdmin 5.2.3 logging in to the project's database server with the
cookie form, the databases `webship_shop` and `webship_library` (made up), and the database accounts `administrator`,
`editor` and `viewer` (see [Users and privileges](#users-and-privileges)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password `dD.123123ddd`:

```bash
git clone https://github.com/webship/phpmyadmin-steps.git
SITE_DIR="$PWD/phpmyadmin-site" phpmyadmin-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://phpmyadminsteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
manager builds the same site in a sites folder and wires this pack into the testing setup of the site. Its accounts are
the same three, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-phpmyadmin --with-needs
bash core/scripts/plugins.sh --activate phpmyadmin --with-needs
bash core/scripts/plugins.sh --install phpmyadmin
bash dev/cmd-phpmyadmin-project.sh phpmyadminsite --install --add-users
bash dev/cmd-tools-testing.sh phpmyadminsite --run
```

That site answers at `https://phpmyadminsite.ddev.site`.

**2. A test project.**

```bash
mkdir database-tests && cd database-tests
npm init -y
npm install --save-dev webship-js @webship-js/phpmyadmin-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/phpmyadmin-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for a page that answers with an error status, and
  // the "Import" tab sends its file through a frame of its own that the site's X-Frame-Options header refuses to
  // show (the import itself goes through).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (400|403|404|500)|X-Frame-Options' },
  launchUrl: process.env.LAUNCH_URL || 'https://phpmyadminsteps.ddev.site',
  users: {
    administrator: { username: 'administrator', password: process.env.CMS_ADMINISTRATOR_PASSWORD || 'dD.123123ddd' },
    editor: { username: 'editor', password: process.env.CMS_EDITOR_PASSWORD || 'dD.123123ddd' },
    viewer: { username: 'viewer', password: process.env.CMS_VIEWER_PASSWORD || 'dD.123123ddd' },
  },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/phpmyadmin-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The shop's data
  Scenario: A reader finds a customer
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "SELECT name, city FROM customers WHERE city = 'Oslo'"
    Then the results should count 1 row in all
    And the "city" of the row with "Dina Moreau" should be "Oslo"
```

The import step takes a path from the folder cucumber-js runs in, or from the pack: a copied `transfer.feature` that
imports `tests/fixtures/import.sql` finds it in `node_modules/@webship-js/phpmyadmin-steps/tests/fixtures/` (copy it
to your project to change it).

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://phpmyadminsteps.ddev.site npx cucumber-js
LAUNCH_URL=https://phpmyadminsite.ddev.site npx cucumber-js       # the Workspace's site
npx cucumber-js tests/features/rows.feature                       # one feature
CUCUMBER_TAGS=@sql npx cucumber-js                                # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/phpmyadmin-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-phpmyadmin`](https://github.com/webship/workspace-phpmyadmin) plugin builds a site and wires
this pack into its tests: see [its Install section](https://github.com/webship/workspace-phpmyadmin#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### The session

| Step | What it does |
| --- | --- |
| `When I choose the language "Deutsch - German"` | The "Language" list above the login form, by the name it shows |
| `Then the login form should be headed "Anmeldung"` | The heading of the login form, in the language chosen |

### Databases, tables and tabs

| Step | What it does |
| --- | --- |
| `When I go to the server start page` | The "Server: …" link of the breadcrumb |
| `When I open the "webship_shop" database` | The database in the navigation panel; its list of tables opens |
| `When I open the "products" table of the "webship_shop" database` | The database, then the table from its list; the rows open |
| `When I open the "SQL" tab` | A tab of the menu at the top by its name; one under "More" is found there |
| `Then I should see the "User accounts" tab` / `should not see` | The tabs follow the page and the privileges of the account |
| `Then the "Browse" tab should be the current one` | The tab marked as the page shown |
| `Then the breadcrumb should name the database "webship_shop"` / `the table "products"` / `the server "db"` | The breadcrumb above the tabs |
| `Then the navigation panel should list the "webship_shop" database` / `should not list` | The databases of the navigation panel |
| `Then the databases page should list "webship_shop"` / `should not list` | The "Databases" page of the server |
| `Then the database should have the tables "customers, orders, products"` / `should not have the table "…"` | The list of tables of the database open |
| `Then the table "products" should hold 30 rows` | Its "Rows" column on that list |
| `Then the table should have the columns "id, sku, name"` | The "Structure" tab of the table open, the columns in their order |
| `Then the "price" column should be of the type "decimal(8,2)"` | The type of a column |
| `Then the table should have the index "PRIMARY"` / `should not have` | The indexes of the table |

### Browsing rows

| Step | What it does |
| --- | --- |
| `Then the results should count 30 rows in all` | The "Showing rows 0 - 24 (30 total …" line |
| `Then the results page should show 25 rows` | The rows of the page of results |
| `Then the results should have the columns "id, sku, name"` | The columns of the grid, in their order |
| `Then the results should have a row with "Iron Pan"` / `should not have` | A row with a cell that holds the text whole |
| `Then the "price" of the row with "Iron Pan" should be "10.50"` | A cell: the column of the row that holds a text |
| `When I sort the results by "price"` / `Then the results should be sorted by "price" ascending` | A click on a column heading (a second click turns the order round); the order of the page |
| `When I go to the next page of results` / `previous` / `first` / `last` | The buttons above the grid |
| `When I filter the rows of the page with "Kite"` / `Then the page should show 2 rows` | The "Search this table" box (nothing is sent to the server) |
| `When I search the table for "Toys" in "category"` | The "Search" tab: a value for a column, "Go", the rows found |

### Running SQL and the messages

| Step | What it does |
| --- | --- |
| `When I run the SQL query "SELECT …"` / `When I run the SQL query:` and a doc string | The SQL box of the page (the "SQL" tab opened when the page has none), sent; waits for the answer under the box. A query that changes or removes data is confirmed first by the browser's own dialog: write webship-js's `Given I will accept the next dialog` before it (`Then the last dialog message should contain "Do you really want to execute"` reads it) |
| `Then I should see the success message "1 row inserted."` | A green box, or a notice that passes (seen as it shows) |
| `Then I should see the error message "#1142 - INSERT command denied"` | A red box: the server's refusal with its error number |
| `Then I should see no error message` | No red box |

### Rows

| Step | What it does |
| --- | --- |
| `When I insert a row into the "customers" table of the "webship_shop" database with:` and a table `\| column \| value \|` | The "Insert" form, the values by column name, "Go" |
| `When I browse the table again` | The "Browse" tab of the table open (after a form sent) |
| `When I edit the row with "Webship test customer" with:` and a table `\| column \| value \|` | "Edit" in that row of the grid, the new values, "Go" |
| `When I start to delete the row with "…"` | "Delete" in that row; the confirmation opens |
| `Then the confirmation should ask "DELETE FROM customers"` | The question of the confirmation dialog |
| `When I confirm` / `When I cancel` | "OK" or "Cancel" in it |
| `When I delete the row with "…"` | "Delete" and "OK"; the row leaves the grid |

### Export and import

| Step | What it does |
| --- | --- |
| `When I export the "customers" table of the "webship_shop" database as "CSV"` | The "Export" tab (the quick method), the format by its name in the "Format" list, "Export"; the file downloaded is kept |
| `When I export the "webship_library" database as "SQL"` | The same for a whole database |
| `Then the exported file should be named "customers.csv"` | The name of the file downloaded |
| `Then the exported file should contain "…"` / `should not contain` | Its text (`\"` for a quote) |
| `When I import the file "tests/fixtures/import.sql" into the "webship_shop" database` | The "Import" tab of the database, the file, "Import"; waits for its message |
| `When I drop the "webship_test_import" table` | "Drop" in its row of the database's list of tables, and "OK" |

### User accounts

| Step | What it does |
| --- | --- |
| `Then the user accounts should list "editor"` / `should not list` | The "User accounts overview" of the server |
| `Then the account "viewer" should have the global privileges "USAGE"` | Its "Global privileges" column |
| `Then the account "viewer" should have the privileges "SELECT, SHOW VIEW" on the "webship_shop" database` / `should have no privileges on the "…" database` | "Edit privileges", its "Database" part |
| `When I try to change my password to "…" retyped as "…"` / `Then the password change should be refused with "The passwords aren't the same!"` | The "Change password" dialog of the start page, refused before anything is sent; the dialog closed |

## Rules of a suite

- **Accounts are configuration.** The build makes the database accounts; a scenario never creates or deletes one, and
  never changes a password (the password steps only meet refusals).
- **What a scenario makes, it removes.** A row it inserts ("Webship test …") is deleted at its end; a table it imports
  (`webship_test_…`) is dropped. The build's `TIDY_ONLY=1` removes the ones a stopped run left behind.
- **The shop and the library are read, not changed**, except for the rows and tables above. The build's
  `COUNTS_ONLY=1` prints the rows and the checksum of every table, so a run that leaves a change behind shows.

## What the manager does that a suite meets

- A click on a tab or a link fetches the next page in the background and swaps it in (the page's own `AJAX.active` flag
  is set meanwhile); the address follows. The steps wait for the flag and for the "Loading" notice to go.
- A query sent from the SQL box is answered under the box (a grid, a green box, or a red one with the server's error
  number); the steps wait for the answer of the request and for it to show.
- Some messages are notices at the top that fade after a few seconds ("The row has been deleted."): the steps watch
  for them as they show.
- A query of the SQL box that changes or removes data (DELETE, DROP, TRUNCATE …) asks first in the browser's own
  dialog; the query step says so when nothing answered it.
- "Delete" and "Drop" ask in a dialog that quotes the statement ("Do you really want to execute "DELETE FROM …"?").
- The navigation panel and the tabs follow the privileges of the account: the server, not the page, refuses what an
  account may not do (the viewer is offered "Insert", and the server answers "#1142 - INSERT command denied").
- The "Change password" dialog checks its two fields in the page and answers with a message box.

## Users and privileges

| User | Privileges | What they can do |
| --- | --- | --- |
| `administrator` | every privilege on every database, with GRANT OPTION | Everything, the user accounts pages too |
| `editor` | every privilege on `webship_shop` only | Rows, tables, import into `webship_shop`; sees no other test database |
| `viewer` | SELECT and SHOW VIEW on `webship_shop` only | Reading; every change is refused by the server |

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` (DDEV has no type of its own for it), PHP 8.3, the project's database server (MariaDB by default;
`DATABASE=mysql:8.0` for MySQL), each container capped at 1 GB:

1. the official release archive `phpMyAdmin-5.2.3-all-languages.tar.gz`, checked against its published SHA-256 and
   unpacked into the docroot (`public/`);
2. `config.inc.php`: the cookie login to the project's database server (no password-less login), a random secret, the
   configuration storage (its own `sql/create_tables.sql`, a control account with a random password), the site's
   address (its HTTPS ends at DDEV's router), no version check, no error reports sent out, and no sort kept between
   visits (`RememberSorting`, so every run starts from the order of the table);
3. the test data [`site/sql/test-data.sql`](site/sql/test-data.sql): `webship_shop` (12 customers, 30 products, 8
   orders, a view `stock_by_category`) and `webship_library` (5 books), all made up;
4. the three database accounts, their password given to the server in a file only its owner reads.

The test data ships in the npm package too (`site/`).

Settings: `PROJECT_NAME`, `SITE_DIR`, `PHP_VERSION`, `DATABASE`, `APP_VERSION`, `ACCOUNT_PASSWORD`, `MEMORY_LIMIT`,
`START_LOCK`; `ACCOUNTS_ONLY=1` makes the accounts again, `CANCEL_ONLY=1` removes them, `DATA_ONLY=1` loads the test
data again, `COUNTS_ONLY=1` prints what the site holds, `TIDY_ONLY=1` removes what a stopped run left behind.

## Not covered

- Creating, changing or deleting user accounts and passwords (the suite never does), the server's status, variables,
  replication and processes pages, routines, events and triggers, the designer and the query builder, central columns,
  tracking, bookmarks, operations on a database (copy, rename), changing a table's structure, the settings pages, two
  servers in one site, other login methods (config, HTTP, sign-on), and themes other than the default one.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand colour the set lists (#6C78AF).
