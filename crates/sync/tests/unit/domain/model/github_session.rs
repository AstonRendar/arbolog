use arbolog_sync::domain::model::{GitHubSession, GrantedTokens, Renewal};

use crate::support::mothers::{SessionMother, EIGHT_HOURS, SIX_MONTHS};

#[test]
fn starts_its_clocks_when_granted() {
    // Arrange
    let tokens = SessionMother::granted("ghu_a", "ghr_a");

    // Act
    let session = GitHubSession::granted(tokens, SessionMother::now());

    // Assert
    assert_eq!(
        (session.access_expires_at(), session.refresh_expires_at()),
        (
            Some(SessionMother::now().plus_seconds(EIGHT_HOURS)),
            Some(SessionMother::now().plus_seconds(SIX_MONTHS))
        )
    );
}

#[test]
fn never_expires_when_github_gives_no_expiry() {
    // Arrange
    let tokens = GrantedTokens {
        access: SessionMother::access("ghu_a"),
        expires_in_seconds: None,
        refresh: None,
        refresh_expires_in_seconds: Some(SIX_MONTHS),
    };
    let session = GitHubSession::granted(tokens, SessionMother::now());

    // Act
    let renewal = session.renewal(SessionMother::now().plus_seconds(SIX_MONTHS * 4));

    // Assert
    assert_eq!(
        (renewal, session.refresh_expires_at()),
        (Renewal::Current(SessionMother::access("ghu_a")), None)
    );
}

#[test]
fn uses_the_access_token_while_it_has_more_than_five_minutes_left() {
    // Arrange
    let session = SessionMother::expiring_in(301);

    // Act
    let renewal = session.renewal(SessionMother::now());

    // Assert
    assert_eq!(
        renewal,
        Renewal::Current(SessionMother::access("ghu_current"))
    );
}

#[test]
fn asks_for_a_refresh_when_the_access_token_is_about_to_expire() {
    // Arrange
    let session = SessionMother::expiring_in(300);

    // Act
    let renewal = session.renewal(SessionMother::now());

    // Assert
    assert_eq!(renewal, Renewal::Due(SessionMother::refresh("ghr_current")));
}

#[test]
fn keeps_the_access_token_until_it_expires_when_it_cannot_be_refreshed() {
    // Arrange
    let session = GitHubSession::restore(
        SessionMother::access("ghu_current"),
        Some(SessionMother::now().plus_seconds(60)),
        None,
        None,
    );

    // Act
    let renewal = session.renewal(SessionMother::now());

    // Assert
    assert_eq!(
        renewal,
        Renewal::Current(SessionMother::access("ghu_current"))
    );
}

#[test]
fn ends_when_both_tokens_have_expired() {
    // Arrange
    let session = GitHubSession::restore(
        SessionMother::access("ghu_current"),
        Some(SessionMother::now()),
        Some(SessionMother::refresh("ghr_current")),
        Some(SessionMother::now()),
    );

    // Act
    let renewal = session.renewal(SessionMother::now());

    // Assert
    assert_eq!(renewal, Renewal::Ended);
}
