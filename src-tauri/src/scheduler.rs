use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

use tauri::AppHandle;

use crate::commands::sync::synchronize_and_notify;
use crate::commands::AppArbolog;
use crate::flush::FlushCoordinator;

const TICK: Duration = Duration::from_secs(30);

pub fn spawn(app: AppHandle, arbolog: Arc<AppArbolog>, flush: Arc<FlushCoordinator>) {
    thread::spawn(move || {
        let mut last_sync = Instant::now();
        loop {
            thread::sleep(TICK);
            if is_due(&arbolog, last_sync) {
                let _ = synchronize_and_notify(
                    &app,
                    &arbolog,
                    &flush,
                    AppArbolog::synchronize_unattended,
                );
                last_sync = Instant::now();
            }
        }
    });
}

fn is_due(arbolog: &AppArbolog, last_sync: Instant) -> bool {
    let minutes = arbolog
        .preferences()
        .map(|preferences| preferences.auto_sync_minutes)
        .unwrap_or(0);
    let interval = Duration::from_secs(u64::from(minutes) * 60);
    minutes > 0
        && last_sync.elapsed() >= interval
        && arbolog
            .repository_status()
            .is_ok_and(|status| status.is_repository)
}
