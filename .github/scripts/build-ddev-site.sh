#!/usr/bin/env bash
# Builds the site the suite runs against: the web database manager at a pinned
# release, from its official release archive (checked against its published
# SHA-256), in a DDEV project of type php (DDEV has no project type of its own
# for it), logging in with the cookie form to the project's own database server
# (MariaDB by default). Its configuration storage is set up with its own
# create_tables.sql and a control account with a random password. Then the test
# data of this pack (site/sql/test-data.sql, all made up): the databases
# webship_shop (customers, products, orders and a view) and webship_library
# (books), and the database accounts below.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME       the DDEV project name                      (default phpmyadminsteps)
#   SITE_DIR           the project folder                         (default a new temporary folder)
#   PHP_VERSION        the PHP of the web container               (default 8.3)
#   DATABASE           the database server, DDEV's type:version   (default DDEV's, MariaDB)
#   APP_VERSION        the release of the application             (default 5.2.3)
#   ACCOUNT_PASSWORD   the password of the accounts below         (default the workspace's shared test password)
#   ACCOUNTS_ONLY      1: build nothing, make the accounts of the site in SITE_DIR again
#   CANCEL_ONLY        1: build nothing, remove the accounts below from the site in SITE_DIR
#   DATA_ONLY          1: build nothing, load the test data again (it replaces both databases)
#   COUNTS_ONLY        1: build nothing, print what the site holds (accounts, tables, rows, checksums), to compare runs
#   TIDY_ONLY          1: build nothing, remove what a stopped run left behind (webship_test_* tables, "Webship test" rows)
#   MEMORY_LIMIT       the memory cap of each container           (default 1g; "" for none)
#   START_LOCK         a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#
# The accounts are configuration: this script creates them and cucumber.js names
# them; the features never create or delete accounts.
#   administrator  every privilege on every database, with GRANT OPTION (the user accounts pages)
#   editor         every privilege on webship_shop only
#   viewer         SELECT and SHOW VIEW on webship_shop only
#
# Only the open-source release is installed: no paid service, no sign-in to any
# service, no version check and no error reports sent out.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-phpmyadminsteps}"
PHP_VERSION="${PHP_VERSION:-8.3}"
APP_VERSION="${APP_VERSION:-5.2.3}"
MEMORY_LIMIT="${MEMORY_LIMIT-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
DEFAULT_PASSWORD='dD.123123ddd'
ACCOUNTS=(administrator editor viewer)

# SQL run as the database server's root account, from the web container.
root_sql() { ddev exec "mysql -h db -uroot -proot $*" < /dev/null; }
root_sql_file() { ddev exec "mysql -h db -uroot -proot < $1" < /dev/null; }

# The accounts. The password goes to the container in a file only its owner
# reads, never on a command line; the file is removed right after.
make_accounts() {
  local pw="${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}" q
  q="${pw//\\/\\\\}"; q="${q//\'/\\\'}"
  (umask 077; {
    for a in "${ACCOUNTS[@]}"; do
      echo "DROP USER IF EXISTS '$a'@'%';"
      echo "CREATE USER '$a'@'%' IDENTIFIED BY '$q';"
    done
    echo "GRANT ALL PRIVILEGES ON *.* TO 'administrator'@'%' WITH GRANT OPTION;"
    echo "GRANT ALL PRIVILEGES ON \`webship_shop\`.* TO 'editor'@'%';"
    echo "GRANT SELECT, SHOW VIEW ON \`webship_shop\`.* TO 'viewer'@'%';"
    echo "FLUSH PRIVILEGES;"
  } > .webship-accounts.sql)
  root_sql_file .webship-accounts.sql || { rm -f .webship-accounts.sql; exit 1; }
  rm -f .webship-accounts.sql
  echo "Accounts: ${ACCOUNTS[*]}"
}
cancel_accounts() {
  root_sql -e "\"DROP USER IF EXISTS 'administrator'@'%', 'editor'@'%', 'viewer'@'%'; FLUSH PRIVILEGES;\""
  echo "Accounts removed: ${ACCOUNTS[*]}"
}
load_data() {
  cp "$REPO_DIR/site/sql/test-data.sql" .webship-test-data.sql
  root_sql_file .webship-test-data.sql
  rm -f .webship-test-data.sql
}
# What the site holds: the accounts, then every table of the test databases with
# its rows and checksum (a run that changes a row and does not put it back shows).
counts() {
  root_sql -N -e "\"SELECT CONCAT('account ', user) FROM mysql.user WHERE user IN ('administrator','editor','viewer') ORDER BY user;
    SELECT CONCAT('table ', table_schema, '.', table_name) FROM information_schema.tables
      WHERE table_schema IN ('webship_shop','webship_library') ORDER BY table_schema, table_name;
    SELECT CONCAT('rows webship_shop.customers ', COUNT(*)) FROM webship_shop.customers;
    SELECT CONCAT('rows webship_shop.products ', COUNT(*)) FROM webship_shop.products;
    SELECT CONCAT('rows webship_shop.orders ', COUNT(*)) FROM webship_shop.orders;
    SELECT CONCAT('rows webship_library.books ', COUNT(*)) FROM webship_library.books;\""
  root_sql -N -e "\"CHECKSUM TABLE webship_shop.customers, webship_shop.products, webship_shop.orders, webship_library.books\"" \
    | sed 's/^/checksum /'
}
tidy() {
  local t
  for t in $(root_sql -N -e "\"SELECT CONCAT(table_schema, '.', table_name) FROM information_schema.tables
      WHERE table_name LIKE 'webship\\_test\\_%'\""); do
    root_sql -e "\"DROP TABLE IF EXISTS $t\"" && echo "Dropped $t"
  done
  root_sql -e "\"DELETE FROM webship_shop.customers WHERE name LIKE 'Webship test%';
    DELETE FROM webship_shop.products WHERE name LIKE 'Webship test%';
    DELETE FROM webship_library.books WHERE title LIKE 'Webship test%';\""
  echo "Tidy: done"
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then make_accounts; exit 0; fi
if [ "${CANCEL_ONLY:-}" = "1" ]; then cancel_accounts; exit 0; fi
if [ "${DATA_ONLY:-}" = "1" ]; then load_data; echo "Test data loaded"; exit 0; fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then counts; exit 0; fi
if [ "${TIDY_ONLY:-}" = "1" ]; then tidy; exit 0; fi

# Node.js 24, the line of the Webship Workspace (the site itself needs none).
DB_ARG=()
if [ -n "${DATABASE:-}" ]; then DB_ARG=(--database="$DATABASE"); fi
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --php-version="$PHP_VERSION" \
  --nodejs-version=24 "${DB_ARG[@]}"
if [ -n "$MEMORY_LIMIT" ]; then
  cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the containers of this project.
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
  db:
    mem_limit: ${MEMORY_LIMIT}
YAML
fi
if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
SITE_URL="$(ddev describe -j | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['primary_url'])")"

# The official release archive, checked against its published SHA-256, unpacked
# into the docroot.
ddev exec "set -e; cd /tmp; base=https://files.phpmyadmin.net/phpMyAdmin/${APP_VERSION}/phpMyAdmin-${APP_VERSION}-all-languages.tar.gz;
  curl -fsSL --retry 3 \$base -o app.tgz; curl -fsSL --retry 3 \$base.sha256 -o app.sha256;
  test \"\$(sha256sum app.tgz | cut -d' ' -f1)\" = \"\$(cut -d' ' -f1 app.sha256)\";
  rm -rf /var/www/html/public; mkdir -p /var/www/html/public;
  tar xzf app.tgz --strip-components=1 -C /var/www/html/public; rm app.tgz app.sha256" < /dev/null

# The configuration: the cookie login to the project's database server, the
# configuration storage with its control account, a temporary folder, no
# version check, no error reports sent out, no password-less login.
BLOWFISH="$(openssl rand -hex 32)"
CONTROL_PASSWORD="$(openssl rand -hex 16)"
(umask 077; cat > .webship-config.inc.php <<PHP
<?php
// Written by the build of the test site.
declare(strict_types=1);

\$cfg['blowfish_secret'] = sodium_hex2bin('${BLOWFISH}');

\$i = 1;
\$cfg['Servers'][\$i]['auth_type'] = 'cookie';
\$cfg['Servers'][\$i]['host'] = 'db';
\$cfg['Servers'][\$i]['compress'] = false;
\$cfg['Servers'][\$i]['AllowNoPassword'] = false;
\$cfg['Servers'][\$i]['controluser'] = 'pma';
\$cfg['Servers'][\$i]['controlpass'] = '${CONTROL_PASSWORD}';
\$cfg['Servers'][\$i]['pmadb'] = 'phpmyadmin';
\$cfg['Servers'][\$i]['bookmarktable'] = 'pma__bookmark';
\$cfg['Servers'][\$i]['relation'] = 'pma__relation';
\$cfg['Servers'][\$i]['table_info'] = 'pma__table_info';
\$cfg['Servers'][\$i]['table_coords'] = 'pma__table_coords';
\$cfg['Servers'][\$i]['pdf_pages'] = 'pma__pdf_pages';
\$cfg['Servers'][\$i]['column_info'] = 'pma__column_info';
\$cfg['Servers'][\$i]['history'] = 'pma__history';
\$cfg['Servers'][\$i]['table_uiprefs'] = 'pma__table_uiprefs';
\$cfg['Servers'][\$i]['tracking'] = 'pma__tracking';
\$cfg['Servers'][\$i]['userconfig'] = 'pma__userconfig';
\$cfg['Servers'][\$i]['recent'] = 'pma__recent';
\$cfg['Servers'][\$i]['favorite'] = 'pma__favorite';
\$cfg['Servers'][\$i]['users'] = 'pma__users';
\$cfg['Servers'][\$i]['usergroups'] = 'pma__usergroups';
\$cfg['Servers'][\$i]['navigationhiding'] = 'pma__navigationhiding';
\$cfg['Servers'][\$i]['savedsearches'] = 'pma__savedsearches';
\$cfg['Servers'][\$i]['central_columns'] = 'pma__central_columns';
\$cfg['Servers'][\$i]['designer_settings'] = 'pma__designer_settings';
\$cfg['Servers'][\$i]['export_templates'] = 'pma__export_templates';

// The address behind the project's router (it ends HTTPS), so the application
// does not warn of an HTTPS mismatch.
\$cfg['PmaAbsoluteUri'] = '${SITE_URL}/';
\$cfg['TempDir'] = '/tmp';
\$cfg['VersionCheck'] = false;
\$cfg['SendErrorReports'] = 'never';
\$cfg['ShowChgPassword'] = true;
// A sort chosen in a grid is not kept for the next visit, so every run starts
// from the order of the table.
\$cfg['RememberSorting'] = false;
PHP
)
mv .webship-config.inc.php public/config.inc.php
chmod 0640 public/config.inc.php
(umask 077; {
  echo "DROP USER IF EXISTS 'pma'@'%';"
  echo "CREATE USER 'pma'@'%' IDENTIFIED BY '${CONTROL_PASSWORD}';"
  echo "GRANT SELECT, INSERT, UPDATE, DELETE ON \`phpmyadmin\`.* TO 'pma'@'%';"
} > .webship-control.sql)
root_sql_file public/sql/create_tables.sql
root_sql_file .webship-control.sql || { rm -f .webship-control.sql; exit 1; }
rm -f .webship-control.sql

# The test data and the accounts.
load_data
make_accounts

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built release ${APP_VERSION} at $SITE_URL"
