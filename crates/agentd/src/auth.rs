//! Layer 4: access. The desktop app signs in on Vercel and receives a **signed token**; the agent
//! server only accepts that token (D77, D78). Asymmetric RS256 with the public key on the server
//! is the recommended setup; HS256 stays for a local smoke test and is refused unless configured.
//!
//! What is verified: signature, expiry (`exp`), issuer/audience, and the plan
//! claim. Nothing about the token is logged.

use jsonwebtoken::errors::ErrorKind;
use jsonwebtoken::{decode, Algorithm, DecodingKey, Validation};
use serde::{Deserialize, Serialize};

use crate::config::Auth;

/// Longest life a session token may claim (`exp - iat`). The issuer signs 5–10 minute tokens.
pub const MAX_LIFETIME_SECONDS: i64 = 3_600;

/// The claims `apps/cloud` must issue. `sub` is the account and `plan` one of `free|pro|team`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Claims {
    /// Account id. Opaque to this service; quotas are keyed by it.
    pub sub: String,
    /// `free` | `pro` | `team`. Checked against the configured limits.
    pub plan: String,
    /// Expiry, seconds since the epoch.
    pub exp: i64,
    #[serde(default)]
    pub iat: Option<i64>,
    #[serde(default)]
    pub iss: Option<String>,
    #[serde(default)]
    pub aud: Option<serde_json::Value>,
    #[serde(default)]
    pub jti: Option<String>,
}

/// What a verified request carries.
#[derive(Debug, Clone, PartialEq)]
pub struct Principal {
    pub sub: String,
    pub plan: String,
    pub expires_at: i64,
}

/// Why a token was refused. The HTTP layer turns every variant into a 401 with one honest line.
#[derive(Debug, thiserror::Error, PartialEq)]
pub enum AuthError {
    #[error("the Authorization header is missing or is not a bearer token")]
    Missing,
    #[error("the token expired")]
    Expired,
    #[error("the token signature is not valid")]
    InvalidSignature,
    #[error("the token algorithm is not the configured one")]
    WrongAlgorithm,
    #[error("the token does not carry the expected claims")]
    InvalidClaims,
    #[error("the token is malformed")]
    Malformed,
    #[error("the plan claim is empty")]
    MissingPlan,
    #[error("the token lives longer than one hour")]
    LifetimeTooLong,
    #[error("invalid auth configuration: {0}")]
    Config(String),
}

impl AuthError {
    /// Honest Spanish text. Never the token, never the reason a signature failed.
    pub fn message(&self) -> String {
        match self {
            AuthError::Missing => "Falta el token de acceso. Inicia sesión en Orbit.".to_string(),
            AuthError::Expired => "Tu sesión expiró. Vuelve a iniciar sesión.".to_string(),
            AuthError::InvalidSignature | AuthError::WrongAlgorithm | AuthError::Malformed => {
                "El token de acceso no es válido. Inicia sesión de nuevo.".to_string()
            }
            AuthError::InvalidClaims | AuthError::MissingPlan => {
                "El token de acceso no trae tu plan. Inicia sesión de nuevo.".to_string()
            }
            AuthError::LifetimeTooLong => {
                "El token de acceso dura demasiado. Inicia sesión de nuevo.".to_string()
            }
            AuthError::Config(_) => {
                "El servicio no pudo verificar el token. Avisa a quien administra el servidor."
                    .to_string()
            }
        }
    }
}

/// Verifies the Vercel token.
pub struct Verifier {
    key: DecodingKey,
    validation: Validation,
    algorithm: Algorithm,
}

impl std::fmt::Debug for Verifier {
    /// Never prints the key material.
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("Verifier")
            .field("algorithm", &self.algorithm)
            .finish_non_exhaustive()
    }
}

impl Verifier {
    /// Reads the key material from the configured place. A missing or unreadable public key is a
    /// startup error: a server that cannot verify tokens must not pretend to be up.
    pub fn from_config(auth: &Auth) -> Result<Self, AuthError> {
        let algorithm = match auth.alg.to_ascii_uppercase().as_str() {
            "RS256" => Algorithm::RS256,
            "HS256" if auth.allow_hs256_dev => Algorithm::HS256,
            "HS256" => {
                return Err(AuthError::Config(
                    "HS256 requires auth.allow_hs256_dev".into(),
                ))
            }
            other => {
                return Err(AuthError::Config(format!(
                    "alg {other} is not accepted; use RS256 (recommended) or HS256"
                )))
            }
        };
        let key = match algorithm {
            Algorithm::RS256 => {
                let path = auth.public_key_file.as_ref().ok_or_else(|| {
                    AuthError::Config("RS256 needs auth.public_key_file".to_string())
                })?;
                let bytes = std::fs::read(path).map_err(|error| {
                    AuthError::Config(format!("cannot read {}: {error}", path.display()))
                })?;
                DecodingKey::from_rsa_pem(&bytes).map_err(|_| {
                    AuthError::Config("the public key is not a PEM RSA key".to_string())
                })?
            }
            Algorithm::HS256 => {
                let name = auth.hs256_secret_env.as_deref().ok_or_else(|| {
                    AuthError::Config("HS256 needs auth.hs256_secret_env".to_string())
                })?;
                let secret = std::env::var(name).map_err(|_| {
                    AuthError::Config(format!("environment variable {name} is missing"))
                })?;
                if secret.len() < 32 {
                    return Err(AuthError::Config(
                        "the HS256 secret must be at least 32 bytes".to_string(),
                    ));
                }
                DecodingKey::from_secret(secret.as_bytes())
            }
            _ => unreachable!("only two algorithms are accepted"),
        };
        let issuer = auth
            .issuer
            .as_deref()
            .filter(|value| !value.trim().is_empty())
            .ok_or_else(|| AuthError::Config("auth.issuer is required".into()))?;
        let audience = auth
            .audience
            .as_deref()
            .filter(|value| !value.trim().is_empty())
            .ok_or_else(|| AuthError::Config("auth.audience is required".into()))?;
        Ok(Self {
            key,
            validation: Self::validation(algorithm, issuer, audience),
            algorithm,
        })
    }

    fn validation(algorithm: Algorithm, issuer: &str, audience: &str) -> Validation {
        let mut validation = Validation::new(algorithm);
        validation.leeway = 30;
        validation.set_required_spec_claims(&["exp", "sub", "iss", "aud"]);
        validation.set_issuer(&[issuer]);
        validation.set_audience(&[audience]);
        validation
    }

    #[cfg(test)]
    pub(crate) fn hs256(secret: &[u8], issuer: &str, audience: &str) -> Self {
        Self {
            key: DecodingKey::from_secret(secret),
            validation: Self::validation(Algorithm::HS256, issuer, audience),
            algorithm: Algorithm::HS256,
        }
    }

    pub fn algorithm(&self) -> Algorithm {
        self.algorithm
    }

    /// Verifies and returns the principal. The token string is never stored or logged.
    pub fn verify(&self, token: &str) -> Result<Principal, AuthError> {
        let token = token.trim();
        if token.is_empty() {
            return Err(AuthError::Missing);
        }
        let data = decode::<Claims>(token, &self.key, &self.validation).map_err(map_error)?;
        let plan = data.claims.plan.trim().to_ascii_lowercase();
        if plan.is_empty() {
            return Err(AuthError::MissingPlan);
        }
        if data.claims.sub.trim().is_empty() {
            return Err(AuthError::InvalidClaims);
        }
        // A session token is short-lived (5–10 minutes at the issuer). One that claims a longer
        // life is refused even with a valid signature: it would outlive a revoked session.
        let issued_at = data.claims.iat.ok_or(AuthError::InvalidClaims)?;
        if issued_at > chrono::Utc::now().timestamp() + self.validation.leeway as i64 {
            return Err(AuthError::InvalidClaims);
        }
        if !(1..=MAX_LIFETIME_SECONDS).contains(&data.claims.exp.saturating_sub(issued_at)) {
            return Err(AuthError::LifetimeTooLong);
        }
        Ok(Principal {
            sub: data.claims.sub,
            plan,
            expires_at: data.claims.exp,
        })
    }
}

fn map_error(error: jsonwebtoken::errors::Error) -> AuthError {
    match error.kind() {
        ErrorKind::ExpiredSignature => AuthError::Expired,
        ErrorKind::InvalidSignature => AuthError::InvalidSignature,
        ErrorKind::InvalidAlgorithm
        | ErrorKind::InvalidAlgorithmName
        | ErrorKind::InvalidRsaKey(_) => AuthError::WrongAlgorithm,
        ErrorKind::InvalidIssuer
        | ErrorKind::InvalidAudience
        | ErrorKind::InvalidSubject
        | ErrorKind::MissingRequiredClaim(_) => AuthError::InvalidClaims,
        _ => AuthError::Malformed,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use jsonwebtoken::{encode, EncodingKey, Header};

    const SECRET: &[u8] = b"a-test-secret-with-at-least-32-bytes!";

    fn claims(sub: &str, plan: &str, exp: i64) -> Claims {
        Claims {
            sub: sub.to_string(),
            plan: plan.to_string(),
            exp,
            iat: Some(now().min(exp - 1)),
            iss: Some("orbit".into()),
            aud: Some(serde_json::json!("agentd")),
            jti: None,
        }
    }

    fn now() -> i64 {
        chrono::Utc::now().timestamp()
    }

    fn sign(claims: &Claims, secret: &[u8]) -> String {
        encode(
            &Header::new(Algorithm::HS256),
            claims,
            &EncodingKey::from_secret(secret),
        )
        .expect("token")
    }

    #[test]
    fn a_valid_token_returns_the_principal_and_its_plan() {
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let token = sign(&claims("user-1", "Pro", now() + 600), SECRET);
        let principal = verifier.verify(&token).expect("valid");
        assert_eq!(principal.sub, "user-1");
        assert_eq!(principal.plan, "pro", "plan is normalized");
    }

    #[test]
    fn an_expired_token_is_refused() {
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let token = sign(&claims("user-1", "free", now() - 60), SECRET);
        assert_eq!(
            verifier.verify(&token).expect_err("expired"),
            AuthError::Expired
        );
    }

    #[test]
    fn a_tampered_or_foreign_signature_is_refused() {
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let mut token = sign(&claims("user-1", "team", now() + 600), SECRET);
        token.push('x');
        assert!(verifier.verify(&token).is_err());
        let foreign = sign(
            &claims("user-1", "team", now() + 600),
            b"another-secret-also-32-bytes-long!!",
        );
        assert_eq!(
            verifier.verify(&foreign).expect_err("foreign"),
            AuthError::InvalidSignature
        );
    }

    #[test]
    fn another_algorithm_is_refused_even_with_the_same_secret() {
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let token = encode(
            &Header::new(Algorithm::HS512),
            &claims("user-1", "free", now() + 600),
            &EncodingKey::from_secret(SECRET),
        )
        .expect("token");
        assert_eq!(
            verifier.verify(&token).expect_err("alg"),
            AuthError::WrongAlgorithm
        );
    }

    #[test]
    fn the_token_without_a_plan_is_refused() {
        #[derive(Serialize)]
        struct NoPlan {
            sub: String,
            exp: i64,
        }
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let token = encode(
            &Header::new(Algorithm::HS256),
            &NoPlan {
                sub: "user-1".into(),
                exp: now() + 600,
            },
            &EncodingKey::from_secret(SECRET),
        )
        .expect("token");
        assert!(verifier.verify(&token).is_err());
    }

    #[test]
    fn issuer_and_audience_are_required_and_checked() {
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let mut good = claims("user-1", "free", now() + 600);
        good.iss = Some("orbit".into());
        good.aud = Some(serde_json::json!("agentd"));
        assert!(verifier.verify(&sign(&good, SECRET)).is_ok());

        let mut absent = good.clone();
        absent.iss = None;
        assert_eq!(
            verifier.verify(&sign(&absent, SECRET)).unwrap_err(),
            AuthError::InvalidClaims
        );
        absent.iss.clone_from(&good.iss);
        absent.aud = None;
        assert_eq!(
            verifier.verify(&sign(&absent, SECRET)).unwrap_err(),
            AuthError::InvalidClaims
        );

        let mut wrong_issuer = good.clone();
        wrong_issuer.iss = Some("someone-else".into());
        assert_eq!(
            verifier
                .verify(&sign(&wrong_issuer, SECRET))
                .expect_err("issuer"),
            AuthError::InvalidClaims
        );

        let mut wrong_audience = good;
        wrong_audience.aud = Some(serde_json::json!("otra"));
        assert_eq!(
            verifier
                .verify(&sign(&wrong_audience, SECRET))
                .expect_err("audience"),
            AuthError::InvalidClaims
        );
    }

    #[test]
    fn issued_at_and_one_hour_lifetime_are_required() {
        let verifier = Verifier::hs256(SECRET, "orbit", "agentd");
        let mut token = claims("user-1", "free", now() + MAX_LIFETIME_SECONDS);
        token.iat = Some(token.exp - MAX_LIFETIME_SECONDS);
        assert!(verifier.verify(&sign(&token, SECRET)).is_ok());
        token.exp += 1;
        assert_eq!(
            verifier.verify(&sign(&token, SECRET)).unwrap_err(),
            AuthError::LifetimeTooLong
        );
        token.iat = None;
        assert_eq!(
            verifier.verify(&sign(&token, SECRET)).unwrap_err(),
            AuthError::InvalidClaims
        );
    }

    #[test]
    fn a_short_hs256_secret_is_a_configuration_error() {
        let auth = Auth {
            alg: "HS256".into(),
            public_key_file: None,
            hs256_secret_env: Some("AGENTD_TEST_SHORT_SECRET".into()),
            allow_hs256_dev: true,
            issuer: Some("orbit".into()),
            audience: Some("agentd".into()),
        };
        // SAFETY: tests run in one process and this variable is only read here.
        std::env::set_var("AGENTD_TEST_SHORT_SECRET", "short");
        let error = Verifier::from_config(&auth).expect_err("short");
        assert!(matches!(error, AuthError::Config(_)));
        std::env::remove_var("AGENTD_TEST_SHORT_SECRET");
    }
}
