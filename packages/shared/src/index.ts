/**
 * `@orbit/shared` — everything the app shares.
 *
 * The `types/` folder is **generated** from `crates/core` by `pnpm gen:types`; never edit it
 * by hand (L2.3, L3.7). This barrel is hand-written on purpose: it is the review surface where
 * a new domain type becomes visible to the TypeScript side. The test in `test/` fails when a
 * generated type is missing here.
 */

export * from "../types/Actor";
export * from "../types/ActorKind";
export * from "../types/BoardColumn";
export * from "../types/Calculation";
export * from "../types/CreateItem";
export * from "../types/DeadlineRequest";
export * from "../types/DeadlineResult";
export * from "../types/DeadlineUnit";
export * from "../types/ExcludedDay";
export * from "../types/ExclusionReason";
export * from "../types/EventName";
export * from "../types/Item";
export * from "../types/ItemKind";
export * from "../types/ItemPriority";
export * from "../types/ItemSource";
export * from "../types/ItemStatus";
export * from "../types/Notice";
export * from "../types/NoticeAnswer";
export * from "../types/NoticeKind";
export * from "../types/PreAction";
export * from "../types/ProposedBlock";
export * from "../types/Profile";
export * from "../types/ProfileKind";
export * from "../types/ProfileVocabulary";
export * from "../types/Project";
export * from "../types/ProjectStatus";
export * from "../types/Question";
export * from "../types/QuestionSource";
export * from "../types/QuestionState";
export * from "../types/QuietHours";
export * from "../types/RuleRef";
export * from "../types/Run";
export * from "../types/RunStatus";
export * from "../types/Space";
export * from "../types/UpdateItem";
