use arbolog_sync::domain::value_object::RepositoryName;

#[test]
fn accepts_the_names_github_allows() {
    // Arrange
    let longest = "a".repeat(100);
    let names = ["notes", "My-Vault_2", ".dotfiles", "a.b", &longest];

    // Act
    let parsed: Vec<String> = names
        .iter()
        .map(|name| {
            RepositoryName::parse(name)
                .expect("valid")
                .as_str()
                .to_string()
        })
        .collect();

    // Assert
    assert_eq!(parsed, names);
}

#[test]
fn trims_surrounding_spaces() {
    // Arrange
    let raw = " notes ";

    // Act
    let name = RepositoryName::parse(raw).expect("valid");

    // Assert
    assert_eq!(name.as_str(), "notes");
}

#[test]
fn rejects_names_github_would_change_or_refuse() {
    // Arrange
    let too_long = "a".repeat(101);
    let names = [
        "",
        "  ",
        "my notes",
        "team/notes",
        "notas-año",
        ".",
        "..",
        "notes.git",
        "NOTES.GIT",
        &too_long,
    ];

    // Act
    let accepted: Vec<&str> = names
        .into_iter()
        .filter(|name| RepositoryName::parse(name).is_ok())
        .collect();

    // Assert
    assert_eq!(accepted, Vec::<&str>::new());
}
