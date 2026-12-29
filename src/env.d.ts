/**
 * Bindings `wrangler types` does not see.
 * Secrets come from `wrangler secret put` / `.dev.vars`.
 * MCP_RESOURCE_URL is the canonical origin of this Worker (no path).
 * workers-oauth-provider 1.x requires it for protected-resource metadata.
 */
interface Env {
	XERO_CLIENT_ID: string;
	XERO_CLIENT_SECRET: string;
	COOKIE_ENCRYPTION_KEY: string;
	XERO_SCOPES_OVERRIDE?: string;
	MCP_RESOURCE_URL: string;
}

declare namespace Cloudflare {
	interface Env {
		XERO_CLIENT_ID: string;
		XERO_CLIENT_SECRET: string;
		COOKIE_ENCRYPTION_KEY: string;
		XERO_SCOPES_OVERRIDE?: string;
		MCP_RESOURCE_URL: string;
	}
}
