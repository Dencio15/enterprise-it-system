use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
pub struct RegisterRequest {
    #[serde(rename = "enrollmentKey")]
    pub enrollment_key: String,
    pub mac: String,
    pub hostname: String,
    pub os: String,
    pub cpu: String,
    pub ram: i32,
    pub ip: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterResponse {
    pub machine_id: String,
    pub machine_token: String,
    pub is_new: bool,
}

pub async fn register(api_url: &str, req: &RegisterRequest) -> Result<RegisterResponse> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::none())
        .build()?;
    let url = format!("{}/api/agent/register", api_url.trim_end_matches('/'));

    let resp = client
        .post(&url)
        .json(req)
        .send()
        .await
        .with_context(|| format!("POST {url}"))?;

    resp.error_for_status()?
        .json::<RegisterResponse>()
        .await
        .context("parsing registration response")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn registration_response_uses_api_casing() {
        let result: RegisterResponse =
            serde_json::from_str(r#"{"machineId":"id","machineToken":"secret","isNew":false}"#)
                .unwrap();
        assert!(!result.is_new);
        assert_eq!(result.machine_id, "id");
    }
}
