Feature: Save a vault to GitHub
  A folder of notes becomes a repository of the account, created by Arbolog.

  Scenario: A plain folder is uploaded to a new repository
    Given the device has a GitHub session that expires in 8 hours
    And GitHub will create the repository on an empty remote
    And a plain folder on device "desk"
    And "desk" writes "Home.md" with "welcome"
    When "desk" saves its vault to GitHub as "notes"
    And "desk" synchronizes
    And device "laptop" cloned the remote vault
    Then "laptop" has "Home.md" with "welcome"

  Scenario: A vault saved to GitHub knows its repository
    Given the device has a GitHub session that expires in 8 hours
    And GitHub will create the repository on an empty remote
    And a plain folder on device "desk"
    When "desk" saves its vault to GitHub as "notes"
    Then the vault of "desk" is saved in the new repository

  Scenario: The name is already taken
    Given the device has a GitHub session that expires in 8 hours
    And a plain folder on device "desk"
    When "desk" saves its vault to GitHub as "taken"
    Then saving to GitHub fails because the name is taken
    And the folder of "desk" was left as it was

  Scenario: The upload is previewed without touching the folder
    Given a plain folder on device "desk"
    And "desk" writes "Home.md" with "welcome"
    And "desk" writes "Ideas/One.md" with "one"
    And "desk" writes ".gitignore" with "private/"
    And "desk" writes "private/Diary.md" with "secret"
    And "desk" has a file "video.mp4" of 101 MB
    When "desk" previews saving its vault to GitHub
    Then the preview counts 4 files
    And the preview warns about "video.mp4"
    And the folder of "desk" was left as it was

  Scenario: The preview of a repository counts committed and new notes
    Given a new local vault on device "desk"
    And "desk" writes "Home.md" with "welcome"
    When "desk" synchronizes
    And "desk" adds "New.md" with "new"
    And "desk" previews saving its vault to GitHub
    Then the preview counts 2 files
