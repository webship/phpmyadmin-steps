@accounts
Feature: User accounts
  The "User accounts" tab of the server lists every database account with its global privileges; "Edit privileges"
  shows an account's privileges on each database. Only an account that may manage accounts sees them. The
  "Change password" dialog of the start page checks the two fields before it sends anything. The suite never
  changes a password, creates or deletes an account.

  Scenario: The administrator reads the accounts and their privileges
    Given I am a logged in user with the "administrator" user
    Then I should see the "User accounts" tab
    And the user accounts should list "editor"
    And the user accounts should list "viewer"
    And the user accounts should not list "webship_test_nobody"
    And the account "administrator" should have the global privileges "ALL PRIVILEGES"
    And the account "viewer" should have the global privileges "USAGE"
    And the account "viewer" should have the privileges "SELECT, SHOW VIEW" on the "webship_shop" database

  Scenario: An account that may not manage accounts is refused
    Given I am a logged in user with the "editor" user
    Then I should not see the "User accounts" tab
    When I go to "/index.php?route=/server/privileges"
    Then I should see the error message "No Privileges"

  Scenario: The password change refuses two different passwords
    Given I am a logged in user with the "viewer" user
    When I try to change my password to "New-pass-1" retyped as "New-pass-2"
    Then the password change should be refused with "The passwords aren't the same!"
    And I should be logged in as "viewer"
