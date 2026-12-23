Feature: Application flows across contexts
  The app opens vaults, remembers them, clones remotes and synchronizes,
  reporting every result and error in the shape the interface expects.

  Scenario: Opening a vault remembers it
    Given a folder "notes" with the note "a.md"
    When the app on "laptop" opens the folder "notes"
    Then the open vault on "laptop" is named "notes"
    And the most recent vault on "laptop" is the folder "notes"
    And the vault on "laptop" lists "a.md"

  Scenario: Working with notes requires an open vault
    When the app on "laptop" lists the vault entries
    Then the app on "laptop" fails with "vault_not_open"

  Scenario: Cloning a remote opens the clone
    Given a remote vault "journal" with "welcome.md" containing "hello"
    When the app on "laptop" clones the remote vault
    Then the open vault on "laptop" is named "journal"
    And the vault on "laptop" lists "welcome.md"

  Scenario: Cloning into an existing folder is refused
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "laptop" cloned the remote vault
    When the app on "laptop" clones the remote vault
    Then the app on "laptop" fails with "already_exists"

  Scenario: Cloning an unsupported address fails with its code
    When the app on "laptop" clones "ftp://git.example.com/vault.git"
    Then the app on "laptop" fails with "invalid_url"

  Scenario: Conflicts reach the interface as conflict copies
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "laptop" cloned the remote vault
    And the app on "phone" cloned the remote vault
    And the app on "laptop" saves "welcome.md" with "from laptop"
    And the app on "laptop" synchronizes
    And the app on "phone" saves "welcome.md" with "from phone"
    When the app on "phone" synchronizes
    Then the last sync on "phone" reported the conflict copy "welcome (conflict 2026-11-21 2245).md" of "welcome.md"
    And the repository on "phone" has nothing pending

  Scenario: In manual mode changes wait until the user uploads them
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "laptop" cloned the remote vault
    And the app on "laptop" uploads changes by hand
    And the app on "laptop" saves "welcome.md" with "half an idea"
    When the app on "laptop" synchronizes on its own
    Then the repository on "laptop" has 1 pending change

  Scenario: In automatic mode changes are uploaded on their own
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "laptop" cloned the remote vault
    And the app on "laptop" saves "welcome.md" with "an idea"
    When the app on "laptop" synchronizes on its own
    Then the repository on "laptop" has nothing pending

  Scenario: Preferences are shown as the interface expects
    When the app on "laptop" sets the language "es", theme "dark" and sync every 10 minutes
    Then the preferences on "laptop" show language "es", theme "dark" and sync every 10 minutes

  Scenario: A token is stored without ever being shown again
    When the app on "laptop" stores the token "token-123"
    Then the app on "laptop" has a token

  Scenario: Creating a vault opens and remembers it
    When the app on "phone" creates the vault "Journal" in the folder "vaults"
    Then the open vault on "phone" is named "Journal"
    And the most recent vault on "phone" is the folder "vaults/Journal"

  Scenario: Deleting a cloned vault frees its folder and forgets it
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "phone" cloned the remote vault
    When the app on "phone" deletes its vault "journal"
    Then the vault "journal" is gone from "phone"
    And the app on "phone" remembers no vaults
    And listing the entries on "phone" fails with "vault_not_open"

  Scenario: The app lists every vault kept in its storage
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "phone" cloned the remote vault
    And the app on "phone" created the vault "Work" in its storage
    When the app on "phone" lists its vaults
    Then the vaults on "phone" are "Work, journal"

  Scenario: Every vault opened is listed, the last used first
    Given a folder "notes" with the note "a.md"
    And a remote vault "journal" with "welcome.md" containing "hello"
    When the app on "laptop" opens the folder "notes"
    And the app on "laptop" clones the remote vault
    And the app on "laptop" lists its vaults without app storage
    Then the vaults on "laptop" are "journal, notes"
    And the vault "journal" on "laptop" is saved in a repository
    And the vault "notes" on "laptop" is only on the device

  Scenario: A vault whose folder is gone is listed as missing
    Given a folder "notes" with the note "a.md"
    When the app on "laptop" opens the folder "notes"
    And the folder "notes" disappears
    And the app on "laptop" lists its vaults without app storage
    Then the vault "notes" on "laptop" is missing

  Scenario: Only vaults kept by the app can be deleted
    Given a folder "notes" with the note "a.md"
    When the app on "laptop" deletes the folder "notes"
    Then the app on "laptop" fails with "invalid_path"
    And the folder "notes" still exists


  Scenario: Choosing the branch to clone
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the remote vault also has the branch "develop"
    Then the app on "laptop" offers the branches "develop, main" of the remote vault, "main" by default
    When the app on "laptop" clones the branch "develop" of the remote vault
    Then the open vault on "laptop" is named "journal"
    And the app on "laptop" is on the branch "develop"

  Scenario: Cloning an impossible branch fails with its code
    Given a remote vault "journal" with "welcome.md" containing "hello"
    When the app on "laptop" clones the branch "not a branch" of the remote vault
    Then the app on "laptop" fails with "invalid_path"

  Scenario: Looking up the branches of an unsupported address fails with its code
    When the app on "laptop" looks up the branches of "ftp://git.example.com/vault.git"
    Then the app on "laptop" fails with "invalid_url"

  Scenario: Switching to another branch of the remote
    Given a remote vault "journal" with "welcome.md" containing "hello"
    And the app on "laptop" cloned the remote vault
    When the app on "laptop" lists its branches
    And the app on "laptop" switches to the branch "nowhere"
    Then the app on "laptop" fails with "not_found"
    And the app on "laptop" is on the branch "main"

  Scenario: Signing in with GitHub through the app
    Given GitHub will authorize the sign-in after 1 pending poll
    And the Arbolog GitHub App was given the repository "team/vault"
    When the app on "laptop" starts signing in with GitHub
    Then the app on "laptop" shows the code "WDJB-MJHT"
    And polling the sign-in on "laptop" answers "pending"
    And polling the sign-in on "laptop" answers "signedIn"
    And the app on "laptop" is signed in with GitHub
    And the app on "laptop" may clone "team/vault"

  Scenario: Polling when no sign-in is in progress fails
    When the app on "laptop" polls the sign-in
    Then the app on "laptop" fails with "sign_in_expired"

  Scenario: Signing out forgets the GitHub session
    Given GitHub will authorize the sign-in after 0 pending polls
    And the app on "laptop" signed in with GitHub
    When the app on "laptop" signs out
    Then the app on "laptop" is not signed in

  Scenario: Saving a new vault to GitHub uploads its notes
    Given GitHub will authorize the sign-in after 0 pending polls
    And the app on "laptop" signed in with GitHub
    And GitHub will create repositories on an empty remote
    And the app on "laptop" created the vault "journal" with "welcome.md" containing "hello"
    When the app on "laptop" saves the vault to GitHub as "journal"
    And the app on "laptop" synchronizes
    Then the remote has "welcome.md"

  Scenario: Saving to GitHub before accepting the permission fails
    Given GitHub will authorize the sign-in after 0 pending polls
    And the app on "laptop" signed in with GitHub
    And the app on "laptop" created the vault "journal" with "welcome.md" containing "hello"
    When the app on "laptop" saves the vault to GitHub as "journal"
    Then the app on "laptop" fails with "repository_creation_not_allowed"
