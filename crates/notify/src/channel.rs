use std::future::Future;

use chrono::NaiveDate;
use orbit_core::{Actor, Notice};
use store::Store;

/// Transport seam for delivery. A channel returns true only for a newly delivered notice.
/// Claim the quota and deduplication key through the store before reporting delivery.
pub trait NoticeChannel: Send + Sync {
    fn send(
        &self,
        store: &Store,
        delivery: Delivery<'_>,
    ) -> impl Future<Output = store::Result<bool>> + Send;
}

pub struct Delivery<'a> {
    pub notice: &'a Notice,
    pub day: NaiveDate,
    pub key: &'a str,
    pub manual: bool,
    pub actor: &'a Actor,
}

#[derive(Clone)]
pub struct InApp;

impl NoticeChannel for InApp {
    async fn send(&self, store: &Store, delivery: Delivery<'_>) -> store::Result<bool> {
        store
            .publish_notice(
                delivery.notice,
                delivery.day,
                delivery.key,
                delivery.manual,
                delivery.actor,
            )
            .await
    }
}
