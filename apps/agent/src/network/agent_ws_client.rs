use anyhow::Result;
use futures_util::{SinkExt, StreamExt};
use serde_json::json;
use std::time::Duration;
use tokio::time::{interval, sleep, timeout, Instant, MissedTickBehavior};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::{connect_async, tungstenite::Message};
use tracing::{error, info, warn};

use crate::commands::handler::handle_command;
use crate::config::Config;
use crate::core::{metrics::MetricsCollector, system_info};

pub async fn run(cfg: &Config, token: &str) -> Result<()> {
    let mut failures = 0;
    loop {
        let start = Instant::now();
        if let Err(e) = connect_and_run(cfg, token).await {
            if let Some(tokio_tungstenite::tungstenite::Error::Http(response)) =
                e.downcast_ref::<tokio_tungstenite::tungstenite::Error>()
            {
                if matches!(response.status().as_u16(), 401 | 403) {
                    anyhow::bail!("Agent identity rejected. Check machine_mac or ask an admin to reset the key before clearing machine_token.");
                }
            }
            error!("Agent connection lost: {e}");
        }
        if start.elapsed() >= Duration::from_secs(60) {
            failures = 0;
        }
        sleep(super::registration::delay(failures)).await;
        failures = failures.saturating_add(1);
    }
}

async fn send<S>(sink: &mut S, message: Message) -> Result<()>
where
    S: futures_util::Sink<Message, Error = tokio_tungstenite::tungstenite::Error> + Unpin,
{
    timeout(Duration::from_secs(10), sink.send(message)).await??;
    Ok(())
}

async fn connect_and_run(cfg: &Config, token: &str) -> Result<()> {
    let preferred = cfg.machine_mac.clone();
    let info = tokio::task::spawn_blocking(move || system_info::collect(&preferred)).await??;
    let mut request = cfg.ws_url.as_str().into_client_request()?;
    request
        .headers_mut()
        .insert("Authorization", format!("Bearer {token}").parse()?);
    request
        .headers_mut()
        .insert("X-Agent-Mac", info.mac_address.parse()?);
    let (ws_stream, _) = timeout(Duration::from_secs(15), connect_async(request)).await??;
    info!("WebSocket connected");
    let (mut sink, mut stream) = ws_stream.split();

    let startup = json!({
        "type": "startup",
        "hostname": info.hostname,
        "mac":      info.mac_address,
        "os":       info.os,
        "cpu":      info.cpu_brand,
        "ram":      info.ram_mb,
        "ip":       info.ip_address,
    });
    send(&mut sink, Message::Text(startup.to_string())).await?;
    info!("Sent startup message");

    // Timers
    let mut heartbeat_tick = interval(Duration::from_secs(cfg.heartbeat_interval_secs));
    let mut metrics_tick = interval(Duration::from_secs(cfg.metrics_interval_secs));

    // Pictures and answers from a remote session, which runs on its own thread
    #[cfg(windows)]
    let (remote_tx, mut remote_rx) = tokio::sync::mpsc::unbounded_channel();
    #[cfg(not(windows))]
    let (_remote_tx, mut remote_rx) = tokio::sync::mpsc::unbounded_channel();
    #[cfg(windows)]
    let mut remote = crate::remote::Remote::new(remote_tx);

    heartbeat_tick.set_missed_tick_behavior(MissedTickBehavior::Skip);
    metrics_tick.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let mut ack_deadline = Instant::now() + Duration::from_secs(75);
    let (metrics_tx, mut metrics_rx) = tokio::sync::mpsc::channel(1);
    let collector = tokio::spawn(async move {
        let mut collector = tokio::task::spawn_blocking(MetricsCollector::new).await?;
        loop {
            metrics_tick.tick().await;
            let (next, sample) = tokio::task::spawn_blocking(move || {
                let sample = collector.collect();
                (collector, sample)
            })
            .await?;
            collector = next;
            if metrics_tx.send(sample).await.is_err() {
                return Ok::<(), tokio::task::JoinError>(());
            }
        }
    });
    struct Stop(tokio::task::AbortHandle);
    impl Drop for Stop {
        fn drop(&mut self) {
            self.0.abort();
        }
    }
    let _stop = Stop(collector.abort_handle());
    loop {
        tokio::select! {
            _ = tokio::time::sleep_until(ack_deadline) => anyhow::bail!("No heartbeat acknowledgement"),
            _ = heartbeat_tick.tick() => {
                send(&mut sink, Message::Text(json!({"type":"heartbeat"}).to_string())).await?;
            }
            sample = metrics_rx.recv() => {
                let mut msg = serde_json::to_value(sample.ok_or_else(|| anyhow::anyhow!("Collector stopped"))?)?;
                msg["type"] = json!("metrics");
                send(&mut sink, Message::Text(msg.to_string())).await?;
            }
            Some(out) = remote_rx.recv() => send(&mut sink, out).await?,
            msg = stream.next() => {
                match msg {
                    None => return Ok(()), // server closed
                    Some(Err(e)) => return Err(e.into()),
                    Some(Ok(Message::Text(text))) => {
                        if serde_json::from_str::<serde_json::Value>(&text).ok().is_some_and(|v| v["type"] == "heartbeatAck") {
                            ack_deadline = Instant::now() + Duration::from_secs(75);
                            continue;
                        }
                        #[cfg(windows)]
                        if remote.handle(&text) {
                            continue;
                        }
                        match handle_command(&text) {
                            Ok(Some(reply)) => {
                                if let Err(e) = send(&mut sink, Message::Text(reply)).await {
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
