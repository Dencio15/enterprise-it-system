use anyhow::Result;
use sysinfo::System;

pub struct SystemInfo {
    pub hostname: String,
    pub mac_address: String,
    pub os: String,
    pub cpu_brand: String,
    pub ram_mb: i32,
    pub ip_address: String,
}

pub fn collect(preferred: &str) -> Result<SystemInfo> {
    let mut sys = System::new();
    sys.refresh_memory();
    sys.refresh_cpu_all();

    let hostname = System::host_name().unwrap_or_else(|| "unknown".into());

    let os = format!(
        "{} {}",
        System::name().unwrap_or_else(|| "Windows".into()),
        System::os_version().unwrap_or_default()
    );

    let cpu_brand = sys
        .cpus()
        .first()
        .map(|c| c.brand().to_string())
        .unwrap_or_else(|| "Unknown CPU".into());

    let ram_mb = (sys.total_memory() / 1024 / 1024) as i32;

    let ip_address = get_local_ip();
    let networks = sysinfo::Networks::new_with_refreshed_list();
    let mac_address = choose_mac(
        networks.iter().map(|(_, nic)| {
            (
                nic.mac_address().0,
                nic.ip_networks()
                    .iter()
                    .any(|net| net.addr.to_string() == ip_address),
            )
        }),
        preferred,
    )
    .ok_or_else(|| {
        anyhow::anyhow!("No matching network adapter. Check machine_mac and network availability.")
    })?;

    Ok(SystemInfo {
        hostname,
        mac_address,
        os,
        cpu_brand,
        ram_mb,
        ip_address,
    })
}

fn choose_mac(adapters: impl Iterator<Item = ([u8; 6], bool)>, preferred: &str) -> Option<String> {
    adapters
        .filter(|(mac, _)| *mac != [0; 6] && mac[0] & 1 == 0)
        .map(|(mac, active)| {
            (
                !active,
                mac[0] & 2 != 0,
                mac.iter()
                    .map(|b| format!("{b:02X}"))
                    .collect::<Vec<_>>()
                    .join(":"),
            )
        })
        .filter(|(_, _, mac)| {
            preferred.is_empty() || mac.eq_ignore_ascii_case(&preferred.replace('-', ":"))
        })
        .min()
        .map(|(_, _, mac)| mac)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stable_identity_excludes_missing_and_multicast_addresses() {
        let a = ([2, 1, 2, 3, 4, 5], false);
        let b = ([4, 1, 2, 3, 4, 5], true);
        assert_eq!(
            choose_mac([a, b].into_iter(), "").as_deref(),
            Some("04:01:02:03:04:05")
        );
        assert_eq!(
            choose_mac([b, a].into_iter(), "02-01-02-03-04-05").as_deref(),
            Some("02:01:02:03:04:05")
        );
        assert!(choose_mac([([0; 6], true), ([255; 6], false)].into_iter(), "").is_none());
        assert!(choose_mac([b].into_iter(), "02:01:02:03:04:05").is_none());
    }
}

fn get_local_ip() -> String {
    use std::net::UdpSocket;
    // Trick: connect to a public IP (no packet sent) to find the outbound interface
    UdpSocket::bind("0.0.0.0:0")
        .and_then(|s| {
            s.connect("8.8.8.8:80")?;
            s.local_addr()
        })
        .map(|addr| addr.ip().to_string())
        .unwrap_or_else(|_| "127.0.0.1".into())
}
