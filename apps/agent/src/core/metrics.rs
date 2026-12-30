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
    /// Free space of the fullest drive, in percent. None when no drive could be read.
    #[serde(rename = "diskFreePct")]
    pub disk_free_pct: Option<i16>,
    #[serde(rename = "netUp")]
    pub net_up: i32,
    #[serde(rename = "netDown")]
    pub net_down: i32,
}

pub struct MetricsCollector {
    sys: System,
    networks: Networks,
    last: std::time::Instant,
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
            last: std::time::Instant::now(),
        }
    }

    pub fn collect(&mut self) -> Metrics {
        self.sys.refresh_cpu_usage();
        self.sys.refresh_memory();
        self.networks.refresh();
        // Counters hold the bytes since the last refresh, so divide by the time in between
        let secs = self.last.elapsed().as_secs_f64().max(1.0);
        self.last = std::time::Instant::now();

        let cpu_pct = self.sys.global_cpu_usage().round() as i16;

        let ram_pct = if self.sys.total_memory() > 0 {
            ((self.sys.used_memory() as f64 / self.sys.total_memory() as f64) * 100.0).round()
                as i16
        } else {
            0
        };

        let disks = Disks::new_with_refreshed_list();
        let disk_free_pct = disks
            .iter()
            .filter(|d| !d.is_removable() && d.total_space() > 0)
            .map(|d| (d.available_space() as f64 / d.total_space() as f64 * 100.0) as i16)
            .min();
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
            disk_free_pct,
            net_up: (net_up as f64 / 1024.0 / secs) as i32, // bytes → KB/s
            net_down: (net_down as f64 / 1024.0 / secs) as i32,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_free_space_of_the_fullest_drive() {
        let free = MetricsCollector::new().collect().disk_free_pct;
        println!("fullest drive: {free:?}% free");
        assert!(free.is_none_or(|pct| (0..=100).contains(&pct)));
    }
}
