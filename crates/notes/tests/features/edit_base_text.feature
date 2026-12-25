Feature: Edit a base as text
  Background:
    Given an empty vault
    And the note "Ana.md" contains "---\ntipo: personaje\n---\n"

  Scenario: A base with an error is read and corrected
    Given the file "Index.base" contains:
      """
      filters: tipo ==
      views:
        - type: table
      """
    When the base "Index.base" is queried
    Then the operation fails because the base is invalid
    When the text "tipo ==" of the base "Index.base" is replaced with:
      """
      tipo == "personaje"
      """
    And the base "Index.base" is queried
    Then the base rows are:
      | path   | cells  |
      | Ana.md | Ana.md |

  Scenario: The text is kept as it is written, comments included
    Given the file "Index.base" contains:
      """
      # People of the saga
      views:   [ {type: table} ]
      """
    When the text "table" of the base "Index.base" is replaced with:
      """
      list
      """
    Then the file "Index.base" reads:
      """
      # People of the saga
      views:   [ {type: list} ]
      """
