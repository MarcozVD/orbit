use events::Event;
use orbit_core::{Actor, EventName, Profile, Space};
use serde::Deserialize;
use serde_json::json;

use crate::{deserialize_rows, Result, Store, StoreError};

const CATALOG: &str = include_str!("../data/profiles.json");

#[derive(Deserialize)]
struct ProfilePackage {
    profile: Profile,
    spaces: Vec<Space>,
}

impl Store {
    pub(super) async fn install_profiles(&self) -> Result<()> {
        let packages: Vec<ProfilePackage> = serde_json::from_str(CATALOG)?;
        let mut tx = self.begin_write().await?;
        for (order, package) in packages.iter().enumerate() {
            sqlx::query(
                "INSERT INTO profiles (id, catalog_order, document) VALUES (?, ?, ?)
                 ON CONFLICT(id) DO UPDATE SET catalog_order = excluded.catalog_order,
                     document = excluded.document
                 WHERE profiles.catalog_order <> excluded.catalog_order
                     OR profiles.document <> excluded.document",
            )
            .bind(&package.profile.id)
            .bind(order as i64)
            .bind(serde_json::to_string(&package.profile)?)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn profiles(&self) -> Result<Vec<Profile>> {
        let rows = sqlx::query_scalar(
            "SELECT document FROM profiles WHERE visible = 1 ORDER BY catalog_order",
        )
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn spaces(&self, profile_id: Option<&str>) -> Result<Vec<Space>> {
        let rows = sqlx::query_scalar(
            "SELECT spaces.document FROM spaces JOIN profiles ON profiles.id = spaces.profile_id
             WHERE (?1 IS NULL OR profile_id = ?1) ORDER BY catalog_order, display_order, spaces.id",
        )
        .bind(profile_id)
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn apply_profile(&self, id: &str, actor: &Actor) -> Result<(Profile, Vec<Space>)> {
        let package = serde_json::from_str::<Vec<ProfilePackage>>(CATALOG)?
            .into_iter()
            .find(|package| package.profile.id == id && package.profile.available)
            .ok_or(StoreError::NotFound)?;
        let mut tx = self.begin_write().await?;
        let mut inserted = 0;
        for space in &package.spaces {
            inserted += sqlx::query(
                "INSERT INTO spaces (id, document) VALUES (?, ?) ON CONFLICT(id) DO NOTHING",
            )
            .bind(&space.id)
            .bind(serde_json::to_string(space)?)
            .execute(&mut *tx)
            .await?
            .rows_affected();
        }
        let rows = sqlx::query_scalar(
            "SELECT document FROM spaces WHERE profile_id = ? ORDER BY display_order, id",
        )
        .bind(id)
        .fetch_all(&mut *tx)
        .await?;
        let spaces = deserialize_rows(rows)?;
        if inserted != 0 {
            self.commit_events(
                tx,
                [Event::new(
                    EventName::ProfileApplied,
                    actor,
                    [
                        ("profile_id", json!(id)),
                        ("space_ids", json!(package.profile.space_ids)),
                    ],
                )],
            )
            .await?;
        } else {
            tx.commit().await?;
        }
        Ok((package.profile, spaces))
    }
}
