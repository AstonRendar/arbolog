use crate::domain::value_object::{Timestamp, UnixTime};

pub trait Clock {
    fn now(&self) -> Timestamp;
    fn unix_time(&self) -> UnixTime;
}

impl<K: Clock> Clock for &K {
    fn now(&self) -> Timestamp {
        (**self).now()
    }

    fn unix_time(&self) -> UnixTime {
        (**self).unix_time()
    }
}
