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

pub fn collect() -> Result<SystemInfo> {
    let mut sys = System::new_all();
    sys.refresh_all();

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

    let mac_address = get_mac_address();
    let ip_address = get_local_ip();

    Ok(SystemInfo {
        hostname,
        mac_address,
        os,
        cpu_brand,
        ram_mb,
        ip_address,
    })
}

fn get_mac_address() -> String {
    // Use the MAC of the first non-loopback network interface
    use std::process::Command;

    #[cfg(windows)]
    {
        let output = Command::new("getmac")
            .args(["/fo", "csv", "/nh"])
            .output();

        if let Ok(out) = output {
            let text = String::from_utf8_lossy(&out.stdout);
            for line in text.lines() {
                let parts: Vec<&str> = line.split(',').collect();
                if let Some(mac) = parts.first() {
                    let mac = mac.trim().trim_matches('"');
                    if !mac.is_empty() && mac != "N/A" {
                        // Normalize XX-XX-XX-XX-XX-XX → XX:XX:XX:XX:XX:XX
                        return mac.replace('-', ":");
                    }
                }
            }
        }
    }

    "00:00:00:00:00:00".into()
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
