use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Config {
    pub api_url: String,
    pub ws_url: String,
    pub machine_token: String,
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
    let raw = std::fs::read_to_string(&path)
        .with_context(|| format!("reading {}", path.display()))?;
    toml::from_str(&raw).with_context(|| "parsing config.toml")
}

pub fn save_token(token: &str) -> Result<()> {
    let path = config_path();
    let mut cfg = load()?;
    cfg.machine_token = token.to_string();
    let serialized = toml::to_string_pretty(&cfg).context("serializing config")?;
    std::fs::write(&path, serialized)
        .with_context(|| format!("writing {}", path.display()))
}
