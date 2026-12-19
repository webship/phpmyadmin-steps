@transfer
Feature: Export and import
  The "Export" tab of a table or a database downloads it in the format chosen; the "Import" tab reads a file in. The
  table the import makes is dropped again at the end of its scenario.

  Scenario: A table exported as CSV
    Given I am a logged in user with the "viewer" user
    When I export the "customers" table of the "webship_shop" database as "CSV"
    Then the exported file should be named "customers.csv"
    And the exported file should contain "\"Amal Haddad\",\"amal.haddad@example.com\""
    And the exported file should not contain "Webship test"

  Scenario: A database exported as SQL
    Given I am a logged in user with the "administrator" user
    When I export the "webship_library" database as "SQL"
    Then the exported file should be named "webship_library.sql"
    And the exported file should contain "CREATE TABLE `books`"
    And the exported file should contain "The Lantern Road"

  Scenario: A file imported into a database, and its table dropped
    Given I am a logged in user with the "editor" user
    When I import the file "tests/fixtures/import.sql" into the "webship_shop" database
    Then I should see the success message "Import has been successfully finished, 2 queries executed."
    When I open the "webship_test_import" table of the "webship_shop" database
    Then the results should count 3 rows in all
    And the results should have a row with "Harbour"
    When I open the "webship_shop" database
    And I drop the "webship_test_import" table
    Then the database should not have the table "webship_test_import"
