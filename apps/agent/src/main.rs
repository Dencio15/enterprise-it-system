mod commands;
mod config;
mod core;
mod network;
#[cfg(windows)]
mod remote;

use anyhow::Result;
use tracing::info;

#[tokio::main]
async fn main() -> Result<()> {
    let mut cfg = config::load()?;

    tracing_subscriber::fmt()
        .with_env_filter(&cfg.log_level)
        .init();

    info!("Enterprise IT Agent starting");

    // Ensure we have a machine token (register if first boot)
    network::registration::ensure_registered(&mut cfg).await?;
    info!("Registered. Token acquired.");

    // Run the WebSocket loop (reconnects automatically)
    network::agent_ws_client::run(&cfg, &cfg.machine_token).await?;

    Ok(())
}
