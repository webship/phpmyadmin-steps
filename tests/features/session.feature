@session
Feature: The session
  The login form of the start page logs a database account in to the server with its user name and its password,
  and shows the server's refusal above the form for anything else. The start page names the account logged in;
  "Log out" at the top of the navigation panel ends the session.

  Scenario: An editor logs in and out
    Given I am an anonymous user
    When I log in as "editor" with the login form
    Then I should be logged in
    And I should be logged in as "editor"
    When I log out
    Then I should see the login form
    And I should not be logged in

  Scenario: A wrong password is refused
    Given I am an anonymous user
    When I log in with the username "viewer" and the password "Not-the-password-1"
    Then the login should be refused with "Access denied for user 'viewer'"
    And I should see the login form
    And I should not be logged in

  Scenario: An account the server does not know is refused
    Given I am an anonymous user
    When I log in with the username "webship_test_nobody" and the password "Not-the-password-1"
    Then the login should be refused with "Access denied for user 'webship_test_nobody'"

  Scenario: The login page speaks the language chosen
    Given I am an anonymous user
    When I choose the language "Deutsch - German"
    Then the login form should be headed "Anmeldung"
    When I choose the language "English"
    Then the login form should be headed "Log in"

  Scenario Outline: Each account of the build logs in
    Given I am a logged in user with the "<account>" user
    Then I should be logged in as "<account>"

    Examples:
      | account       |
      | administrator |
      | editor        |
      | viewer        |
