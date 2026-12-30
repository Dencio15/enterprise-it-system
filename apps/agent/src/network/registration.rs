use crate::config::Config;
use crate::core::system_info;
use crate::network::api_client::{register, RegisterRequest};
use anyhow::Result;
use tracing::{info, warn};

pub fn delay(attempt: u32) -> std::time::Duration {
    std::time::Duration::from_millis((1000u64 << attempt.min(5)) + u64::from(rand::random::<u8>()))
}

pub async fn ensure_registered(cfg: &mut Config) -> Result<()> {
    if !cfg.machine_token.is_empty() {
        return Ok(());
    }
    let mut attempt = 0;
    let info = loop {
        let preferred = cfg.machine_mac.clone();
        match tokio::task::spawn_blocking(move || system_info::collect(&preferred)).await? {
            Ok(info) => break info,
            Err(e) => {
                warn!("{e}");
                tokio::time::sleep(delay(attempt)).await;
                attempt = attempt.saturating_add(1);
            }
        }
    };
    if cfg.enrollment_key.is_empty() {
        use rand::RngCore;
        let mut bytes = [0u8; 32];
        rand::rngs::OsRng.try_fill_bytes(&mut bytes)?;
        cfg.enrollment_key = bytes.iter().map(|b| format!("{b:02x}")).collect();
        cfg.machine_mac = info.mac_address.clone();
        cfg.save()?;
    }
    let req = RegisterRequest {
        enrollment_key: cfg.enrollment_key.clone(),
        mac: info.mac_address,
        hostname: info.hostname,
        os: info.os,
        cpu: info.cpu_brand,
        ram: info.ram_mb,
        ip: info.ip_address,
    };
    for attempt in 0.. {
        match register(&cfg.api_url, &req).await {
            Ok(resp) => {
                anyhow::ensure!(
                    !resp.machine_id.is_empty() && !resp.machine_token.is_empty(),
                    "Missing registration identity"
                );
                cfg.machine_token = resp.machine_token;
                cfg.enrollment_key.clear();
                cfg.save()?;
                info!(is_new = resp.is_new, "Registration confirmed");
                return Ok(());
            }
            Err(e) => {
                if let Some(status) = e
                    .downcast_ref::<reqwest::Error>()
                    .and_then(reqwest::Error::status)
                {
                    if status.is_client_error() && !matches!(status.as_u16(), 408 | 409 | 429) {
                        anyhow::bail!("Registration rejected ({status}). Verify identity and inventory; an existing PC requires an admin key reset.");
                    }
                }
                warn!("Registration unavailable. Retrying with the saved enrollment key.");
                tokio::time::sleep(delay(attempt)).await;
            }
        }
    }
    unreachable!()
}

#[cfg(test)]
mod tests {
    #[test]
    fn backoff_is_bounded() {
        assert!(super::delay(0).as_millis() >= 1000);
        assert!(super::delay(100).as_secs() <= 32);
    }
}
