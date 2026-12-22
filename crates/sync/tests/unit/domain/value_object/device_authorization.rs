use arbolog_sync::domain::value_object::DeviceAuthorization;

#[test]
fn keeps_what_the_user_needs_to_sign_in() {
    // Arrange
    let uri = "https://github.example.com/login/device";

    // Act
    let authorization =
        DeviceAuthorization::new("device-1", "WDJB-MJHT", uri, 5, 900).expect("valid");

    // Assert
    assert_eq!(
        (
            authorization.device_code(),
            authorization.user_code(),
            authorization.verification_uri(),
            authorization.interval_seconds(),
            authorization.expires_in_seconds()
        ),
        ("device-1", "WDJB-MJHT", uri, 5, 900)
    );
}

#[test]
fn polls_every_five_seconds_when_no_interval_is_given() {
    // Arrange
    let uri = "https://github.example.com/login/device";

    // Act
    let authorization =
        DeviceAuthorization::new("device-1", "WDJB-MJHT", uri, 0, 900).expect("valid");

    // Assert
    assert_eq!(authorization.interval_seconds(), 5);
}

#[test]
fn rejects_missing_codes_or_an_insecure_address() {
    // Arrange
    let attempts = [
        ("", "WDJB-MJHT", "https://github.example.com/login/device"),
        ("device-1", " ", "https://github.example.com/login/device"),
        (
            "device-1",
            "WDJB-MJHT",
            "http://github.example.com/login/device",
        ),
    ];

    // Act
    let accepted = attempts
        .into_iter()
        .filter(|(device, user, uri)| DeviceAuthorization::new(device, user, uri, 5, 900).is_ok())
        .count();

    // Assert
    assert_eq!(accepted, 0);
}

#[test]
fn never_shows_the_device_code_when_debug_printed() {
    // Arrange
    let authorization = DeviceAuthorization::new(
        "secret-device-code",
        "WDJB-MJHT",
        "https://github.example.com/login/device",
        5,
        900,
    )
    .expect("valid");

    // Act
    let printed = format!("{authorization:?}");

    // Assert
    assert!(!printed.contains("secret-device-code") && printed.contains("WDJB-MJHT"));
}
