@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description and a hint, so that a step that would pass anywhere is caught.
  They only read the site.

  Scenario: An account is not another
    Fails with: Expected "editor" (editor) to be logged in, but the server page names "viewer".
    Given I am a logged in user with the "viewer" user
    Then I should be logged in as "editor"

  Scenario: An account logged in is logged in
    Fails with: Expected nobody to be logged in
    Given I am a logged in user with the "viewer" user
    Then I should not be logged in

  Scenario: A visitor is not logged in
    Fails with: Expected an account to be logged in, but the start page shows the login form.
    Given I am an anonymous user
    Then I should be logged in

  Scenario: A wrong password is not refused with another message
    Fails with: Expected the login page to refuse the login with "Your account is locked"
    Given I am an anonymous user
    When I log in with the username "viewer" and the password "Not-the-password-1"
    Then the login should be refused with "Your account is locked"

  Scenario: The editor does not see a database it holds no privilege on
    Fails with: Expected the navigation panel to list "webship_library".
    Given I am a logged in user with the "editor" user
    Then the navigation panel should list the "webship_library" database

  Scenario: A tab the account may not open is absent
    Fails with: Expected a "User accounts" tab
    Given I am a logged in user with the "editor" user
    Then I should see the "User accounts" tab

  Scenario: A table has its own rows only
    Fails with: Expected the table "products" to hold 31 rows, the structure page says 30.
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    Then the table "products" should hold 31 rows

  Scenario: The columns of a table, in their order
    Fails with: Expected the columns "id", "name", "sku"
    Given I am a logged in user with the "viewer" user
    When I open the "products" table of the "webship_shop" database
    And I open the "Structure" tab
    Then the table should have the columns "id, name, sku, category, price, stock"

  Scenario: The total of the results
    Fails with: Expected the results to count 31 rows in all, the page says "Showing rows 0 - 24 (30 total
    Given I am a logged in user with the "viewer" user
    When I open the "products" table of the "webship_shop" database
    Then the results should count 31 rows in all

  Scenario: A row that is not there
    Fails with: Expected a row with "Webship test absent".
    Given I am a logged in user with the "viewer" user
    When I open the "products" table of the "webship_shop" database
    Then the results should have a row with "Webship test absent"

  Scenario: A cell has its own value
    Fails with: Expected the "price" of the row with "Iron Pan" to be "99.00", found "10.50".
    Given I am a logged in user with the "viewer" user
    When I open the "products" table of the "webship_shop" database
    Then the "price" of the row with "Iron Pan" should be "99.00"

  Scenario: The rows are not in order before a sort
    Fails with: Expected the "price" column in ascending order
    Given I am a logged in user with the "viewer" user
    When I open the "products" table of the "webship_shop" database
    Then the results should be sorted by "price" ascending

  Scenario: A query that works shows no error
    Fails with: Expected an error message with "#1064"
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "SELECT COUNT(*) AS total FROM products"
    Then I should see the error message "#1064"

  Scenario: A query that is refused is no success
    Fails with: Expected a success message with "1 row inserted."
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "INSERT INTO customers (name, email, city, created_at) VALUES ('Webship test refused', 'refused@example.com', 'Oslo', '2026-12-01')"
    Then I should see the success message "1 row inserted."

  Scenario: An export holds what the table holds
    Fails with: Expected "customers.csv" to contain "Webship test absent".
    Given I am a logged in user with the "viewer" user
    When I export the "customers" table of the "webship_shop" database as "CSV"
    Then the exported file should contain "Webship test absent"

  Scenario: An account's privileges on a database are its own
    Fails with: Expected "viewer" to have the privileges "ALL PRIVILEGES" on "webship_shop", found "SELECT,SHOW VIEW".
    Given I am a logged in user with the "administrator" user
    Then the account "viewer" should have the privileges "ALL PRIVILEGES" on the "webship_shop" database

  Scenario: The password change refuses with its own message
    Fails with: Expected the password change to be refused with "The password is empty!", it said "The passwords aren't the same!".
    Given I am a logged in user with the "viewer" user
    When I try to change my password to "New-pass-1" retyped as "New-pass-2"
    Then the password change should be refused with "The password is empty!"

  Scenario: A query that removes rows is not sent unconfirmed
    Fails with: The page asked to confirm the query ("Do you really want to execute "DELETE FROM orders WHERE id = 1"?"), and the step did not.
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "DELETE FROM orders WHERE id = 1"
