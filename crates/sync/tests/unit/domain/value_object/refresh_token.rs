use arbolog_sync::domain::value_object::RefreshToken;

#[test]
fn exposes_the_secret_on_demand() {
    // Arrange
    let raw = "ghr_example_secret";

    // Act
    let token = RefreshToken::new(raw).expect("valid");

    // Assert
    assert_eq!(token.expose(), "ghr_example_secret");
}

#[test]
fn never_shows_the_secret_when_debug_printed() {
    // Arrange
    let token = RefreshToken::new("ghr_example_secret").expect("valid");

    // Act
    let printed = format!("{token:?}");

    // Assert
    assert!(!printed.contains("ghr_example_secret"));
}

#[test]
fn rejects_blank_tokens_or_tokens_with_whitespace() {
    // Arrange
    let raws = ["", " ", "ghr abc"];

    // Act
    let accepted = raws
        .into_iter()
        .filter(|raw| RefreshToken::new(raw).is_ok())
        .count();

    // Assert
    assert_eq!(accepted, 0);
}
