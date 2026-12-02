/**
 * External providers.
 *
 * Payments, video delivery, DRM, email, SMS, WhatsApp and geo are reached only
 * through provider interfaces defined here and backed by simulators. Every
 * record a simulator creates carries `is_simulated: true`, and every simulated
 * screen or action shows the DevBadge ("DEV – Simulated").
 *
 * Provider interfaces and their simulators arrive in a later step; this module
 * documents the boundary so product code never talks to a vendor directly.
 */
export const PROVIDER_KINDS = ["payments", "video", "drm", "email", "sms", "whatsapp", "geo"];

export const PROVIDERS_LAYER = "providers";