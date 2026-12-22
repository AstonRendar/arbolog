use arbolog_sync::domain::value_object::UnixTime;

#[test]
fn moves_forward_by_seconds() {
    // Arrange
    let time = UnixTime::from_seconds(100);

    // Act
    let later = time.plus_seconds(20);

    // Assert
    assert_eq!(later.seconds(), 120);
}

#[test]
fn saturates_instead_of_overflowing() {
    // Arrange
    let time = UnixTime::from_seconds(u64::MAX - 1);

    // Act
    let later = time.plus_seconds(10);

    // Assert
    assert_eq!(later.seconds(), u64::MAX);
}

#[test]
fn tells_which_time_comes_first() {
    // Arrange
    let earlier = UnixTime::from_seconds(1);
    let later = UnixTime::from_seconds(2);

    // Act
    let order = (
        earlier.is_before(&later),
        later.is_before(&earlier),
        earlier.is_before(&earlier),
    );

    // Assert
    assert_eq!(order, (true, false, false));
}
