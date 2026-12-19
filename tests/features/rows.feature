@rows
Feature: Inserting, editing and deleting rows
  The "Insert" tab of a table opens a form with a field per column; "Edit" in a row of the grid opens the same form
  with its values. "Delete" in a row asks to confirm with the statement it is about to send. The row the scenario
  inserts is deleted again at its end.

  Scenario: An editor inserts, edits and deletes a row
    Given I am a logged in user with the "editor" user
    When I insert a row into the "customers" table of the "webship_shop" database with:
      | column     | value                    |
      | name       | Webship test customer    |
      | email      | webship.test@example.com |
      | city       | Oslo                     |
      | created_at | 2026-12-01               |
    Then I should see the success message "1 row inserted."
    When I browse the table again
    Then the results should count 13 rows in all
    And the "city" of the row with "Webship test customer" should be "Oslo"
    When I edit the row with "Webship test customer" with:
      | column | value  |
      | city   | Bergen |
    Then I should see the success message "1 row affected."
    When I browse the table again
    Then the "city" of the row with "Webship test customer" should be "Bergen"
    When I start to delete the row with "Webship test customer"
    Then the confirmation should ask "DELETE FROM customers"
    When I cancel
    Then the results should have a row with "Webship test customer"
    When I delete the row with "Webship test customer"
    Then the results should not have a row with "Webship test customer"
    When I browse the table again
    Then the results should count 12 rows in all

  Scenario: An account that may only read is refused by the server
    Given I am a logged in user with the "viewer" user
    When I insert a row into the "customers" table of the "webship_shop" database with:
      | column     | value                   |
      | name       | Webship test refused    |
      | email      | refused@example.com     |
      | city       | Oslo                    |
      | created_at | 2026-12-01              |
    Then I should see the error message "INSERT command denied to user 'viewer'"
