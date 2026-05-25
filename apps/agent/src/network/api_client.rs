use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize)]
pub struct RegisterRequest {
    pub mac: String,
    pub hostname: String,
    pub os: String,
    pub cpu: String,
    pub ram: i32,
    pub ip: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterResponse {
    pub machine_id: String,
    pub machine_token: String,
    pub is_new: bool,
}

pub async fn register(
    api_url: &str,
    req: &RegisterRequest,
) -> Result<RegisterResponse> {
    let client = reqwest::Client::new();
    let url = format!("{}/api/agent/register", api_url);

    let resp = client
        .post(&url)
        .json(req)
        .send()
        .await
        .with_context(|| format!("POST {url}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        anyhow::bail!("registration failed {status}: {body}");
    }

    resp.json::<RegisterResponse>()
        .await
        .context("parsing registration response")
}
