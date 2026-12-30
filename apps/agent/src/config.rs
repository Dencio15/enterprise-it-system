use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Clone, Deserialize, Serialize)]
pub struct Config {
    pub api_url: String,
    pub ws_url: String,
    pub machine_token: String,
    #[serde(default)]
    pub machine_mac: String,
    #[serde(default)]
    pub enrollment_key: String,
    pub log_level: String,
    pub metrics_interval_secs: u64,
    pub heartbeat_interval_secs: u64,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            api_url: "http://localhost:5064".into(),
            ws_url: "ws://localhost:5064/ws/agent".into(),
            machine_token: String::new(),
            machine_mac: String::new(),
            enrollment_key: String::new(),
            log_level: "info".into(),
            metrics_interval_secs: 5,
            heartbeat_interval_secs: 30,
        }
    }
}

fn config_path() -> PathBuf {
    // Prefer config.toml next to the executable; fall back to current dir
    if let Ok(exe) = std::env::current_exe() {
        let sibling = exe.with_file_name("config.toml");
        if sibling.exists() {
            return sibling;
        }
    }
    PathBuf::from("config.toml")
}

pub fn load() -> Result<Config> {
    let path = config_path();
    if !path.exists() {
        return Ok(Config::default());
    }
    let raw =
        std::fs::read_to_string(&path).with_context(|| format!("reading {}", path.display()))?;
    let cfg: Config = toml::from_str(&raw).map_err(|_| anyhow::anyhow!("Invalid config.toml"))?;
    cfg.validate()?;
    Ok(cfg)
}

impl Config {
    fn validate(&self) -> Result<()> {
        anyhow::ensure!(
            (1..=30).contains(&self.heartbeat_interval_secs),
            "heartbeat_interval_secs must be 1..30"
        );
        anyhow::ensure!(
            (1..=3600).contains(&self.metrics_interval_secs),
            "metrics_interval_secs must be 1..3600"
        );
        anyhow::ensure!(
            self.api_url.starts_with("http://") || self.api_url.starts_with("https://"),
            "Invalid API URL"
        );
        anyhow::ensure!(
            self.ws_url.starts_with("ws://") || self.ws_url.starts_with("wss://"),
            "Invalid socket URL"
        );
        Ok(())
    }

    pub fn save(&self) -> Result<()> {
        let path = config_path();
        let tmp = path.with_extension(format!("tmp-{}", rand::random::<u64>()));
        let serialized = toml::to_string_pretty(self).context("serializing config")?;
        use std::io::Write;
        let mut file = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&tmp)?;
        file.write_all(serialized.as_bytes())?;
        file.sync_all()?;
        drop(file);
        std::fs::rename(&tmp, &path).context("replacing config.toml")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_intervals_fail_before_tokio_timers() {
        let mut cfg = Config::default();
        assert!(cfg.validate().is_ok());
        cfg.heartbeat_interval_secs = 0;
        assert!(cfg.validate().is_err());
        cfg.heartbeat_interval_secs = 30;
        cfg.metrics_interval_secs = 0;
        assert!(cfg.validate().is_err());
    }
}
