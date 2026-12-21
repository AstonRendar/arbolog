Feature: List the vaults kept in a folder
  On mobile, vaults live in the app storage; the vault switcher lists them all.

  Scenario: Every folder is a vault, sorted by name
    Given a folder of vaults with "work, Diary, journal, .cache"
    When the vaults in the folder are listed
    Then the vaults are "Diary, journal, work"

  Scenario: A folder that does not exist yet holds no vaults
    When the vaults in a missing folder are listed
    Then there are no vaults
