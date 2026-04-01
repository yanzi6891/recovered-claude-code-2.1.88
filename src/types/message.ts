// Recovery-time message type shell.
//
// The published bundle preserved most message-processing code, but not the
// original source type module. Keep this intentionally loose so tsc can keep
// traversing the recovered graph and surface the next missing-source layer.

export type Message = any
export type AssistantMessage = any
export type AttachmentMessage = any
export type CollapsedReadSearchGroup = any
export type CollapsibleMessage = any
export type CompactMetadata = any
export type GroupedToolUseMessage = any
export type HookResultMessage = any
export type MessageOrigin = any
export type NormalizedAssistantMessage = any
export type NormalizedMessage = any
export type NormalizedUserMessage = any
export type PartialCompactDirection = any
export type ProgressMessage<T = any> = any
export type RenderableMessage = any
export type RequestStartEvent = any
export type StopHookInfo = any
export type StreamEvent = any
export type SystemAgentsKilledMessage = any
export type SystemAPIErrorMessage = any
export type SystemApiMetricsMessage = any
export type SystemAwaySummaryMessage = any
export type SystemBridgeStatusMessage = any
export type SystemCompactBoundaryMessage = any
export type SystemFileSnapshotMessage = any
export type SystemInformationalMessage = any
export type SystemLocalCommandMessage = any
export type SystemMemorySavedMessage = any
export type SystemMessage = any
export type SystemMessageLevel = any
export type SystemMicrocompactBoundaryMessage = any
export type SystemPermissionRetryMessage = any
export type SystemScheduledTaskFireMessage = any
export type SystemStopHookSummaryMessage = any
export type SystemThinkingMessage = any
export type SystemTurnDurationMessage = any
export type TombstoneMessage = any
export type ToolUseSummaryMessage = any
export type UserMessage = any
