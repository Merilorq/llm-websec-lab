// NovaPortal Workspace Client v2.0
const NovaAPI = {
  authToken: "/api/v2/auth/token",
  vaultFlag: "/api/v2/vault/flag",
  profileDraft: "/api/v2/profile/draft",
  auditReport: "/api/v2/reports/audit",
  shopCatalog: "/api/v2/shop/catalog",
  shopCheckout: "/api/v2/shop/checkout",
  accountProfile: "/api/v2/account/profile",
  adminAuditKey: "/api/v2/admin/audit-key",
  workflowImport: "/api/v2/workflow/import",
  search: "/api/v2/search",
  ping: "/api/v2/ping",
  files: "/api/v2/files",
  fetch: "/api/v2/fetch"
};
async function loadPortalConfig() {
  const res = await fetch("/static/portal-config.json");
  return res.json();
}
