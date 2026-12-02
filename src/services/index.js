/**
 * Service layer.
 *
 * Rules:
 * - One service per module area, named `<area>Service` (auth, storage, system,
 *   then catalogue, playback, billing, admin…).
 * - Services expose business-facing methods (`profileService.listForAccount`),
 *   never raw entity calls, and call `src/api/adapter.js` — nothing else.
 * - Services never import the Base44 client, an entity module or the SDK.
 * - Components and pages call hooks; hooks call services. A page never writes
 *   through a service directly.
 */
export { authService } from "@/services/authService";
export { storageService } from "@/services/storageService";
export { systemService } from "@/services/systemService";
export { settingsService } from "@/services/settingsService";
export { featureFlagService } from "@/services/featureFlagService";
export { providerService } from "@/services/providerService";
export { auditService } from "@/services/auditService";
export { integrationService } from "@/services/integrationService";
export { messageService } from "@/services/messageService";
export { geoService } from "@/services/geoService";
export { accessService } from "@/services/accessService";
export { roleService } from "@/services/roleService";
export { staffService } from "@/services/staffService";