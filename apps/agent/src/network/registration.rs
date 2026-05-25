use anyhow::Result;
use tracing::info;

use crate::config::{self, Config};
use crate::core::system_info;
use crate::network::api_client::{register, RegisterRequest};

/// Returns the machine token, registering with the backend if we don't have one yet.
pub async fn ensure_registered(cfg: &Config) -> Result<String> {
    if !cfg.machine_token.is_empty() {
        info!("Using existing machine token from config");
        return Ok(cfg.machine_token.clone());
    }

    info!("No machine token found — registering with backend at {}", cfg.api_url);

    let info = tokio::task::spawn_blocking(system_info::collect)
        .await??;

    let req = RegisterRequest {
        mac: info.mac_address,
        hostname: info.hostname,
        os: info.os,
        cpu: info.cpu_brand,
        ram: info.ram_mb,
        ip: info.ip_address,
    };

    let resp = register(&cfg.api_url, &req).await?;
    info!(
        machine_id = %resp.machine_id,
        is_new = resp.is_new,
        "Registration successful"
    );

    config::save_token(&resp.machine_token)?;
    info!("Machine token saved to config.toml");

    Ok(resp.machine_token)
}
