Feature: Clone a vault
  A device brings the branch the user works on, which is not always the default one.

  Scenario: The branches of a remote are known before cloning it
    Given a remote vault with "welcome.md" containing "hello"
    And the remote also has the branch "develop" with "draft.md" containing "work"
    When the branches of the remote vault are looked up
    Then the remote vault opens on "main" and has the branches "develop, main"

  Scenario: A remote without commits has no branches
    Given an empty remote vault
    When the branches of the remote vault are looked up
    Then the remote vault has no branches

  Scenario: Cloning another branch than the default one
    Given a remote vault with "welcome.md" containing "hello"
    And the remote also has the branch "develop" with "draft.md" containing "work"
    When device "laptop" clones the branch "develop" of the remote vault
    Then "laptop" has "draft.md" with "work"
    When "laptop" lists its branches
    Then "laptop" is on "develop" and knows the branches "develop, main"

  Scenario: Cloning a branch nobody has fails
    Given a remote vault with "welcome.md" containing "hello"
    When device "laptop" clones the branch "nowhere" of the remote vault
    Then cloning fails because the branch does not exist
