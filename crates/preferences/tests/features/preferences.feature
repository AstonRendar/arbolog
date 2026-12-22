Feature: Preferences
  Preferences survive restarts of the app.

  Scenario: A first start uses the defaults
    Given the app has never been started
    When the preferences are read
    Then the language follows the system
    And the theme is "system"
    And automatic sync runs every 5 minutes

  Scenario: Changed preferences are kept after a restart
    Given the app has never been started
    When the language is set to "zh-CN" with theme "dark" and sync every 30 minutes
    And the app restarts
    And the preferences are read
    Then the language is "zh-CN"
    And the theme is "dark"
    And automatic sync runs every 30 minutes

  Scenario: Recently opened vaults are remembered across restarts
    Given the app has never been started
    When the vault "/vaults/work" is opened
    And the vault "/vaults/home" is opened
    And the app restarts
    And the preferences are read
    Then the last vault is "/vaults/home"
    And the known vaults are "/vaults/home, /vaults/work"

  Scenario: Recently run commands are remembered across restarts
    Given the app has never been started
    When the command "switcher:open" is run
    And the command "app:open-settings" is run
    And the app restarts
    And the preferences are read
    Then the recent commands are "app:open-settings, switcher:open"

  Scenario: Uploading by hand is remembered across restarts
    Given the app has never been started
    When changes are set to be uploaded by hand
    And the app restarts
    And the preferences are read
    Then changes are uploaded in "manual" mode

  Scenario: Preferences of earlier versions are kept
    Given preferences saved by Arbolog 0.8.0
    When the preferences are read
    Then the theme is "dark"
    And the known vaults are "/vaults/work"
    And changes are uploaded in "automatic" mode

  Scenario: An unreadable preferences file is reported
    Given the preferences file is corrupt
    When the preferences are read
    Then reading the preferences fails
