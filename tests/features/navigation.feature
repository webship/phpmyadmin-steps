@navigation
Feature: Databases, tables and tabs
  The navigation panel lists the databases an account may see; a database opens on the list of its tables, a table
  on its rows. The tabs at the top follow the page and the privileges of the account, and the breadcrumb names
  where the page is. The "Structure" tab of a table lists its columns, their types and its indexes.

  Scenario: An editor sees only the database it holds privileges on
    Given I am a logged in user with the "editor" user
    Then the navigation panel should list the "webship_shop" database
    And the navigation panel should not list the "webship_library" database
    And the databases page should list "webship_shop"
    And the databases page should not list "webship_library"

  Scenario: The administrator sees every database
    Given I am a logged in user with the "administrator" user
    Then the navigation panel should list the "webship_library" database
    And the databases page should list "webship_library"

  Scenario: A database lists its tables and their rows
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    Then the breadcrumb should name the database "webship_shop"
    And the database should have the tables "customers, orders, products, stock_by_category"
    And the table "products" should hold 30 rows
    And the table "customers" should hold 12 rows
    And the "Structure" tab should be the current one

  Scenario: A table opens on its rows, and its tabs
    Given I am a logged in user with the "editor" user
    When I open the "products" table of the "webship_shop" database
    Then the breadcrumb should name the table "products"
    And the "Browse" tab should be the current one
    And I should see the "Insert" tab
    And I should see the "Export" tab
    When I open the "SQL" tab
    Then the "SQL" tab should be the current one
    When I go to the server start page
    Then I should not see the "User accounts" tab

  Scenario: The structure of a table
    Given I am a logged in user with the "viewer" user
    When I open the "orders" table of the "webship_shop" database
    And I open the "Structure" tab
    Then the table should have the columns "id, customer_id, product_id, quantity, ordered_at"
    And the "quantity" column should be of the type "int(11)"
    And the "ordered_at" column should be of the type "date"
    And the table should have the index "PRIMARY"
    And the table should have the index "customer_id"
    And the table should not have the index "quantity"
