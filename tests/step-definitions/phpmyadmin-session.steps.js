'use strict';

// The session: logging in to the database server with the cookie login form,
// by a handle of the users registry or by a user name and a password, the
// refusal of the form, logging out, who is logged in, and the language of the
// login page.
//
// Accounts are configuration, not test data: they are database accounts listed
// in cucumber.js (`worldParameters.users`) and made once by the build of the
// site. A feature never creates or deletes one.

const { Given, When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  appUrl,
  open,
  settle,
  eventually,
  resolveUser,
  LOGIN_HINT,
  onLoginForm,
  loginError,
  signedInAs,
  submitLogin,
  logInAs,
  logOut,
} = require('./phpmyadmin-helpers');

/**
 * Log in to the database server as an account of the users registry
 * (`worldParameters.users` in cucumber.js), by its handle, through the login
 * form. The browser ends on the start page of the server.
 *
 * Example #1: Given I am a logged in user with the "editor" user
 * Example #2: Given we are a logged in user with the "viewer" user
 * Example #3: Given I am a logged in user with "administrator"
 * Example #4: And I am a logged in user with the "editor" user
 * Example #5: Given I am a logged in user with the "administrator" user
 */
Given(/^(I am |we are )*a logged in user with( the)* "([^"]*)"( user)*$/, { timeout: 120000 }, async function (pronounCase, theCase, handle, _unused1) {
  await logInAs(this, handle);
});

/**
 * Log in through the login form as an account of the users registry, as a
 * person does: the start page, the user name, the password, "Log in". The step
 * fails when the server refuses the login.
 *
 * Example #1: When I log in as "viewer" with the login form
 * Example #2: When we log in as "editor" with the login form
 * Example #3: And I log in as "administrator" with the login form
 * Example #4: When I log in as "editor" with the login form
 * Example #5: Given I log in as "viewer" with the login form
 */
When(/^(I |we )*log in as "([^"]*)" with the login form$/, { timeout: 120000 }, async function (pronounCase, handle) {
  await logInAs(this, handle);
});

/**
 * Send the login form with a user name and a password as given, for the
 * refusals: the step itself never fails on a refusal (assert it with "the login
 * should be refused with").
 *
 * Example #1: When I log in with the username "editor" and the password "Not-the-password-1"
 * Example #2: When we log in with the username "nobody" and the password "Not-the-password-1"
 * Example #3: And I log in with the username "viewer" and the password "wrong"
 * Example #4: When I log in with the username "administrator" and the password "Wrong-1"
 * Example #5: Given I log in with the username "editor" and the password "x"
 */
When(/^(I |we )*log in with the username "([^"]*)" and the password "([^"]*)"$/, { timeout: 120000 }, async function (pronounCase, username, password) {
  this.__loginRefusal = await submitLogin(this, { username, password });
});

/**
 * The login form refused the login, with a message that holds the given text
 * (the server's own answer, such as "Access denied for user").
 *
 * Example #1: Then the login should be refused with "Cannot log in to the database server"
 * Example #2: Then the login should be refused with "Access denied for user 'editor'"
 * Example #3: And the login should be refused with "Access denied"
 * Example #4: Then the login should be refused with "(using password: YES)"
 * Example #5: And the login should be refused with "Access denied for user 'nobody'"
 */
Then(/^the login should be refused with "([^"]*)"$/, async function (text) {
  const refusal = await eventually(this, () => loginError(this), (t) => clean(t).toLowerCase().includes(clean(text).toLowerCase()), (t) => friendly({
    message: `Expected the login page to refuse the login with "${text}", found ${t && typeof t === 'string' ? `"${t}"` : 'no refusal'}.`,
    hint: 'The refusal shows in red boxes above the login form ("Cannot log in to the ... server" and the server\'s own "Access denied for user ..."). Did the login go through?',
  }), 5000);
  return refusal;
});

/**
 * An account is logged in (the page is not the login form). Opens the start
 * page of the server.
 *
 * Example #1: Then I should be logged in
 * Example #2: Then we should be logged in
 * Example #3: And I should be logged in
 * Example #4: Then I should not be logged in
 * Example #5: And we should not be logged in
 */
Then(/^(I |we )*should( not)* be logged in$/, async function (pronounCase, notCase) {
  await open(this, appUrl(this));
  const loginForm = await onLoginForm(this);
  if (notCase && !loginForm) {
    throw friendly({ message: `Expected nobody to be logged in, but the start page opened the server page as "${await signedInAs(this)}".`, hint: 'Log out first ("When I log out"), or start as "I am an anonymous user".' });
  }
  if (!notCase && loginForm) {
    throw friendly({ message: 'Expected an account to be logged in, but the start page shows the login form.', hint: LOGIN_HINT });
  }
});

/**
 * The account the start page names ("User: editor@..." in the Database server
 * box) is the one of the users registry, by its handle.
 *
 * Example #1: Then I should be logged in as "editor"
 * Example #2: Then we should be logged in as "viewer"
 * Example #3: And I should be logged in as "administrator"
 * Example #4: Then I should be logged in as "viewer"
 * Example #5: And we should be logged in as "editor"
 */
Then(/^(I |we )*should be logged in as "([^"]*)"$/, async function (pronounCase, handle) {
  const user = resolveUser(this, handle);
  const who = await signedInAs(this);
  if (who !== user.username) {
    throw friendly({
      message: who ? `Expected "${user.username}" (${handle}) to be logged in, but the server page names "${who}".` : `Expected "${user.username}" (${handle}) to be logged in, but the start page shows the login form.`,
      hint: 'The start page names the account in its "Database server" box ("User: <name>@<host>").',
    });
  }
});

/**
 * Log out with the "Log out" link at the top of the navigation panel; the
 * login form comes back.
 *
 * Example #1: When I log out
 * Example #2: When we log out
 * Example #3: And I log out
 * Example #4: Then I log out
 * Example #5: Given I log out
 */
When(/^(I |we )*log out$/, async function (_unused1) {
  await settle(this);
  await logOut(this);
});

/**
 * The page shows (or does not show) the login form: the user name, the
 * password and "Log in".
 *
 * Example #1: Then I should see the login form
 * Example #2: Then we should see the login form
 * Example #3: And I should see the login form
 * Example #4: Then I should not see the login form
 * Example #5: And we should not see the login form
 */
Then(/^(I |we )*should( not)* see the login form$/, async function (pronounCase, notCase) {
  const page = this.page;
  const shown = await eventually(this, () => page.locator('#login_form #input_username').isVisible(), (v) => (notCase ? !v : v), () => friendly({
    message: notCase ? `Expected no login form, but ${page.url()} shows it.` : `Expected the login form, but ${page.url()} shows none.`,
    hint: LOGIN_HINT,
  }), 5000);
  return shown;
});

/**
 * Choose the language of the login page by the name its "Language" list
 * shows; the page loads again in that language.
 *
 * Example #1: When I choose the language "Deutsch - German"
 * Example #2: When we choose the language "Français - French"
 * Example #3: And I choose the language "English"
 * Example #4: When I choose the language "Español - Spanish"
 * Example #5: Then I choose the language "English"
 */
When(/^(I |we )*choose the language "([^"]*)"$/, async function (pronounCase, language) {
  const page = this.page;
  if (!(await onLoginForm(this))) await open(this, appUrl(this));
  const select = page.locator('#languageSelect');
  if (!(await select.count())) {
    throw friendly({ message: `No "Language" list on ${page.url()}.`, hint: 'The language list sits above the login form of a site that ships more than one language.' });
  }
  const names = await select.locator('option').allTextContents();
  if (!names.map(clean).includes(clean(language))) {
    throw friendly({ message: `The "Language" list has no "${language}". Some it has: ${listed(names.slice(0, 12))}.`, hint: 'Use the name as the list shows it, such as "Deutsch - German".' });
  }
  await Promise.all([page.waitForLoadState('load', { timeout: budget(this) }), select.selectOption({ label: language })]);
  await page.waitForSelector('#login_form', { timeout: budget(this) });
});

/**
 * The heading of the login form reads a text (in the language chosen).
 *
 * Example #1: Then the login form should be headed "Anmeldung"
 * Example #2: Then the login form should be headed "Log in"
 * Example #3: And the login form should be headed "Connexion"
 * Example #4: Then the login form should be headed "Iniciar sesión"
 * Example #5: And the login form should be headed "Log in"
 */
Then(/^the login form should be headed "([^"]*)"$/, async function (text) {
  const page = this.page;
  await eventually(this, () => page.evaluate(() => {
    const header = document.querySelector('#login_form .card-header');
    return header ? header.textContent.replace(/\s+/g, ' ').trim() : '';
  }), (t) => t === clean(text), (t) => friendly({
    message: `Expected the login form to be headed "${text}", found ${t && typeof t === 'string' ? `"${t}"` : 'no login form'}.`,
    hint: 'The heading of the login card follows the language chosen in the "Language" list.',
  }), 5000);
});
