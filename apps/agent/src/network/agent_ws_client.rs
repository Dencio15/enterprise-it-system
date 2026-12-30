use anyhow::Result;
use futures_util::{SinkExt, StreamExt};
use serde_json::json;
use std::time::Duration;
use tokio::time::{interval, sleep};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use tracing::{error, info, warn};

use crate::config::Config;
use crate::commands::handler::handle_command;
use crate::core::{metrics::MetricsCollector, system_info};

const RECONNECT_DELAY_SECS: u64 = 5;

pub async fn run(cfg: &Config, token: &str) -> Result<()> {
    loop {
        match connect_and_run(cfg, token).await {
            Ok(()) => info!("WebSocket connection closed cleanly"),
            Err(e) => error!("WebSocket error: {e:#}"),
        }
        warn!("Reconnecting in {RECONNECT_DELAY_SECS}s...");
        sleep(Duration::from_secs(RECONNECT_DELAY_SECS)).await;
    }
}

async fn connect_and_run(cfg: &Config, token: &str) -> Result<()> {
    let url = format!("{}?token={}", cfg.ws_url, urlenccode(token));
    info!("Connecting to {}", cfg.ws_url);

    let (ws_stream, _) = connect_async(&url)
        .await
        .map_err(|e| anyhow::anyhow!("connect failed: {e}"))?;

    info!("WebSocket connected");

    let (mut sink, mut stream) = ws_stream.split();

    // Send startup message
    let info = tokio::task::spawn_blocking(system_info::collect).await??;
    let startup = json!({
        "type": "startup",
        "hostname": info.hostname,
        "mac":      info.mac_address,
        "os":       info.os,
        "cpu":      info.cpu_brand,
        "ram":      info.ram_mb,
        "ip":       info.ip_address,
    });
    sink.send(Message::Text(startup.to_string().into())).await?;
    info!("Sent startup message");

    // Timers
    let mut heartbeat_tick = interval(Duration::from_secs(cfg.heartbeat_interval_secs));
    let mut metrics_tick   = interval(Duration::from_secs(cfg.metrics_interval_secs));

    // Pictures and answers from a remote session, which runs on its own thread
    #[cfg(windows)]
    let (remote_tx, mut remote_rx) = tokio::sync::mpsc::unbounded_channel();
    #[cfg(not(windows))]
    let (_remote_tx, mut remote_rx) = tokio::sync::mpsc::unbounded_channel();
    #[cfg(windows)]
    let mut remote = crate::remote::Remote::new(remote_tx);

    let mut collector = tokio::task::spawn_blocking(MetricsCollector::new).await?;

    loop {
        tokio::select! {
            _ = heartbeat_tick.tick() => {
                let hb = json!({ "type": "heartbeat" });
                if let Err(e) = sink.send(Message::Text(hb.to_string().into())).await {
                    return Err(anyhow::anyhow!("heartbeat send failed: {e}"));
                }
            }

            _ = metrics_tick.tick() => {
                let m = tokio::task::spawn_blocking({
                    // We can't move collector into spawn_blocking on every tick.
                    // Instead collect synchronously — sysinfo refresh is fast.
                    let m = collector.collect();
                    move || m
                }).await?;

                let msg = json!({
                    "type":    "metrics",
                    "cpuPct":  m.cpu_pct,
                    "ramPct":  m.ram_pct,
                    "diskGb":  m.disk_gb,
                    "diskFreePct": m.disk_free_pct,
                    "netUp":   m.net_up,
                    "netDown": m.net_down,
                });
                if let Err(e) = sink.send(Message::Text(msg.to_string().into())).await {
                    return Err(anyhow::anyhow!("metrics send failed: {e}"));
                }
            }

            Some(out) = remote_rx.recv() => {
                sink.send(out).await.map_err(|e| anyhow::anyhow!("remote send failed: {e}"))?;
            }

            msg = stream.next() => {
                match msg {
                    None => return Ok(()), // server closed
                    Some(Err(e)) => return Err(e.into()),
                    Some(Ok(Message::Text(text))) => {
                        #[cfg(windows)]
                        if remote.handle(&text) {
                            continue;
                        }
                        match handle_command(&text) {
                            Ok(Some(reply)) => {
                                if let Err(e) = sink.send(Message::Text(reply.into())).await {
                                    return Err(anyhow::anyhow!("taskResult send failed: {e}"));
                                }
                            }
                            Ok(None) => {}
                            Err(e) => warn!("Command handler error: {e:#}"),
                        }
                    }
                    Some(Ok(Message::Close(_))) => return Ok(()),
                    Some(Ok(_)) => {} // ping/pong/binary — ignore
                }
            }
        }
    }
}

fn urlenccode(s: &str) -> String {
    s.chars()
        .flat_map(|c| match c {
            'A'..='Z' | 'a'..='z' | '0'..='9' | '-' | '_' | '.' | '~' => {
                vec![c]
            }
            c => format!("%{:02X}", c as u32).chars().collect(),
        })
        .collect()
}
