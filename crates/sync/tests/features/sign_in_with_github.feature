Feature: Sign in with GitHub
  The device signs in through the Arbolog GitHub App with the device flow. Its access
  token expires and is refreshed before Git needs it.

  Scenario: Signing in stores a GitHub session
    Given GitHub will authorize the device after 2 pending polls
    When the device starts signing in with GitHub
    And the device polls GitHub until the sign-in ends
    Then the device was shown the code "WDJB-MJHT"
    And the device is signed in with GitHub
    And Git uses the access token "ghu_first"

  Scenario: Losing the connection while the user is in the browser does not cancel the sign-in
    Given the connection will be lost for 2 polls
    And GitHub will authorize the device after 1 pending polls
    When the device starts signing in with GitHub
    And the device polls GitHub until the sign-in ends
    Then the device is signed in with GitHub

  Scenario: The user denies access
    Given GitHub will deny the sign-in
    When the device starts signing in with GitHub
    And the device polls GitHub until the sign-in ends
    Then the sign-in failed because it was denied
    And the device is not signed in

  Scenario: A session about to expire is refreshed before Git uses it
    Given the device has a GitHub session that expires in 2 minutes
    And GitHub will refresh it with the access token "ghu_renewed"
    Then Git uses the access token "ghu_renewed"
    And Git uses the access token "ghu_renewed"
    And GitHub refreshed the session 1 time

  Scenario: A session GitHub no longer refreshes is forgotten
    Given the device has a GitHub session that expires in 2 minutes
    And GitHub will refuse to refresh it
    Then Git has no access token
    And the device is not signed in

  Scenario: Listing the repositories Arbolog may reach
    Given the device has a GitHub session that expires in 8 hours
    And the Arbolog GitHub App was given "team/zeta" and "team/alpha"
    When the device lists the repositories it may reach
    Then the repositories are "team/alpha, team/zeta"
