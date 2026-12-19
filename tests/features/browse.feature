@browse
Feature: Browsing rows
  A table's rows show in a grid, 25 a page, under a "Showing rows ..." line. A click on a column heading sorts by
  that column (a second click turns the order round), the buttons above the grid page through the rows, the
  "Search this table" box hides the rows of the page that do not match, and the "Search" tab finds rows by value.

  Background:
    Given I am a logged in user with the "viewer" user
    And I open the "products" table of the "webship_shop" database

  Scenario: The rows of a table, a page at a time
    Then the results should count 30 rows in all
    And the results page should show 25 rows
    And the results should have the columns "id, sku, name, category, price, stock"
    And the results should have a row with "Iron Pan"
    And the "price" of the row with "Iron Pan" should be "10.50"
    When I go to the next page of results
    Then the results page should show 5 rows
    When I go to the first page of results
    Then the results page should show 25 rows

  Scenario: Sorting by a column, both ways
    When I sort the results by "price"
    Then the results should be sorted by "price" ascending
    And the results should count 30 rows in all
    When I sort the results by "price"
    Then the results should be sorted by "price" descending

  Scenario: Filtering the rows of the page
    When I filter the rows of the page with "Kite"
    Then the page should show 2 rows
    When I filter the rows of the page with ""
    Then the page should show 25 rows

  Scenario: Searching the table by a value
    When I search the table for "Toys" in "category"
    Then the results should count 7 rows in all
    And the results should have a row with "Wooden Train"
    And the results should not have a row with "Iron Pan"
