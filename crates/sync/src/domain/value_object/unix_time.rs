#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct UnixTime(u64);

impl UnixTime {
    pub fn from_seconds(seconds: u64) -> Self {
        Self(seconds)
    }

    pub fn seconds(&self) -> u64 {
        self.0
    }

    pub fn plus_seconds(&self, seconds: u64) -> Self {
        Self(self.0.saturating_add(seconds))
    }

    pub fn is_before(&self, other: &Self) -> bool {
        self.0 < other.0
    }
}
