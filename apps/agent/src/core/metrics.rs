use serde::Serialize;
use sysinfo::{Disks, Networks, System};

#[derive(Debug, Clone, Serialize)]
pub struct Metrics {
    #[serde(rename = "cpuPct")]
    pub cpu_pct: i16,
    #[serde(rename = "ramPct")]
    pub ram_pct: i16,
    #[serde(rename = "diskGb")]
    pub disk_gb: i16,
    #[serde(rename = "netUp")]
    pub net_up: i32,
    #[serde(rename = "netDown")]
    pub net_down: i32,
}

pub struct MetricsCollector {
    sys: System,
    networks: Networks,
}

impl MetricsCollector {
    pub fn new() -> Self {
        let mut sys = System::new_all();
        sys.refresh_all();
        // First CPU reading is always 0 — discard it
        std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
        sys.refresh_cpu_usage();

        Self {
            sys,
            networks: Networks::new_with_refreshed_list(),
        }
    }

    pub fn collect(&mut self) -> Metrics {
        self.sys.refresh_cpu_usage();
        self.sys.refresh_memory();
        self.networks.refresh();

        let cpu_pct = self.sys.global_cpu_usage().round() as i16;

        let ram_pct = if self.sys.total_memory() > 0 {
            ((self.sys.used_memory() as f64 / self.sys.total_memory() as f64) * 100.0).round()
                as i16
        } else {
            0
        };

        let disks = Disks::new_with_refreshed_list();
        let disk_gb = disks
            .iter()
            .map(|d| d.total_space())
            .sum::<u64>();
        let disk_gb = (disk_gb / 1024 / 1024 / 1024) as i16;

        // Sum all non-loopback interfaces
        let (net_up, net_down) = self
            .networks
            .iter()
            .filter(|(name, _)| !name.contains("Loopback") && !name.contains("lo"))
            .fold((0i64, 0i64), |(up, dn), (_, data)| {
                (up + data.transmitted() as i64, dn + data.received() as i64)
            });

        Metrics {
            cpu_pct,
            ram_pct,
            disk_gb,
            net_up: (net_up / 1024) as i32,   // bytes → KB/s (per interval)
            net_down: (net_down / 1024) as i32,
        }
    }
}
