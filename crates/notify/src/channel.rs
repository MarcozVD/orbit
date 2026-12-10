use std::{future::Future, pin::Pin};

use chrono::NaiveDate;
use orbit_core::{Actor, Notice};
use store::Store;

/// Transport seam for delivery. A channel returns true only for a newly delivered notice.
/// Claim the quota and deduplication key through the store before reporting delivery.
///
/// The future is boxed so the engine can keep the channel behind `Arc<dyn NoticeChannel>` and
/// choose it at runtime (`ORBIT_TELEGRAM`) without making the engine generic.
pub trait NoticeChannel: Send + Sync {
    fn send<'a>(
        &'a self,
        store: &'a Store,
        delivery: Delivery<'a>,
    ) -> Pin<Box<dyn Future<Output = store::Result<bool>> + Send + 'a>>;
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
    fn send<'a>(
        &'a self,
        store: &'a Store,
        delivery: Delivery<'a>,
    ) -> Pin<Box<dyn Future<Output = store::Result<bool>> + Send + 'a>> {
        Box::pin(async move {
            store
                .publish_notice(
                    delivery.notice,
                    delivery.day,
                    delivery.key,
                    delivery.manual,
                    delivery.actor,
                )
                .await
        })
    }
}
