use arbolog_shared::application::use_case::UseCase;

use crate::domain::port::{AuthorizationServer, HostingError};
use crate::domain::value_object::DeviceAuthorization;

pub struct StartSignIn<A> {
    server: A,
}

impl<A: AuthorizationServer> StartSignIn<A> {
    pub fn new(server: A) -> Self {
        Self { server }
    }
}

impl<A: AuthorizationServer> UseCase for StartSignIn<A> {
    type Request = ();
    type Response = DeviceAuthorization;
    type Error = HostingError;

    fn execute(&self, _: Self::Request) -> Result<Self::Response, Self::Error> {
        self.server.request_device_code()
    }
}
