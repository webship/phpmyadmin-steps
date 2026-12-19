@sql
Feature: Running SQL
  The "SQL" tab of the server, a database or a table holds a box for a query. Its answer shows under the box: the
  rows a query reads in a grid, the rows another one changes in a green box, the server's refusal in a red box with
  its error number.

  Scenario: A query that reads rows
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "SELECT name, city FROM customers WHERE city = 'Oslo'"
    Then I should see no error message
    And the results should count 1 row in all
    And the results should have the columns "name, city"
    And the "city" of the row with "Dina Moreau" should be "Oslo"

  Scenario: A query over several lines, on a view
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query:
      """
      SELECT category, products, stock
        FROM stock_by_category
       ORDER BY category
      """
    Then the results should count 4 rows in all
    And the results should have the columns "category, products, stock"
    And the "products" of the row with "Toys" should be "7"

  Scenario: A query with a mistake is refused with the server's message
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "SELEKT * FROM customers"
    Then I should see the error message "#1064 - You have an error in your SQL syntax"

  Scenario: An account that may only read cannot change rows
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I run the SQL query "INSERT INTO customers (name, email, city, created_at) VALUES ('Webship test refused', 'refused@example.com', 'Oslo', '2026-12-01')"
    Then I should see the error message "#1142 - INSERT command denied to user 'viewer'"

  Scenario: A query that removes rows asks first, and the server refuses it to an account that may only read
    Given I am a logged in user with the "viewer" user
    When I open the "webship_shop" database
    And I will accept the next dialog
    And I run the SQL query "DELETE FROM orders WHERE id = 1"
    Then the last dialog message should contain "Do you really want to execute"
    And I should see the error message "DELETE command denied to user 'viewer'"

  Scenario: A query that changes nothing reports it
    Given I am a logged in user with the "editor" user
    When I open the "webship_shop" database
    And I run the SQL query "UPDATE products SET stock = stock WHERE sku = 'K-018'"
    Then I should see the success message "0 rows affected."
