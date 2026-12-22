use crate::domain::value_object::{
    AutoSyncMinutes, KnownVaults, Locale, RecentCommands, RelativeVaultPathError, SyncMode, Theme,
};

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Preferences {
    locale: Option<Locale>,
    theme: Theme,
    auto_sync_minutes: AutoSyncMinutes,
    sync_mode: SyncMode,
    known_vaults: KnownVaults,
    recent_commands: RecentCommands,
}

impl Preferences {
    pub fn restore(
        locale: Option<Locale>,
        theme: Theme,
        auto_sync_minutes: AutoSyncMinutes,
        sync_mode: SyncMode,
        known_vaults: KnownVaults,
        recent_commands: RecentCommands,
    ) -> Self {
        Self {
            locale,
            theme,
            auto_sync_minutes,
            sync_mode,
            known_vaults,
            recent_commands,
        }
    }

    pub fn with_settings(
        &self,
        locale: Option<Locale>,
        theme: Theme,
        auto_sync_minutes: AutoSyncMinutes,
        sync_mode: SyncMode,
    ) -> Self {
        Self {
            locale,
            theme,
            auto_sync_minutes,
            sync_mode,
            ..self.clone()
        }
    }

    pub fn remember_vault(&self, path: &str) -> Result<Self, RelativeVaultPathError> {
        Ok(Self {
            known_vaults: self.known_vaults.remember(path)?,
            ..self.clone()
        })
    }

    pub fn remember_command(&self, id: &str) -> Self {
        Self {
            recent_commands: self.recent_commands.remember(id),
            ..self.clone()
        }
    }

    pub fn forget_vault(&self, path: &str) -> Self {
        Self {
            known_vaults: self.known_vaults.forget(path),
            ..self.clone()
        }
    }

    pub fn locale(&self) -> Option<Locale> {
        self.locale
    }

    pub fn theme(&self) -> Theme {
        self.theme
    }

    pub fn auto_sync_minutes(&self) -> AutoSyncMinutes {
        self.auto_sync_minutes
    }

    pub fn sync_mode(&self) -> SyncMode {
        self.sync_mode
    }

    pub fn known_vaults(&self) -> &KnownVaults {
        &self.known_vaults
    }

    pub fn recent_commands(&self) -> &RecentCommands {
        &self.recent_commands
    }

    pub fn last_vault(&self) -> Option<&str> {
        self.known_vaults.paths().first().map(String::as_str)
    }
}
