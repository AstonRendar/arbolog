use arbolog_sync::domain::value_object::{HostedRepository, RemoteUrl};

#[test]
fn describes_a_repository_the_account_can_reach() {
    // Arrange
    let url = RemoteUrl::parse("https://git.example.com/team/vault.git").expect("valid");

    // Act
    let repository = HostedRepository::new("team/vault", url.clone(), true);

    // Assert
    assert_eq!(
        (
            repository.full_name(),
            repository.url(),
            repository.is_private()
        ),
        ("team/vault", &url, true)
    );
}
