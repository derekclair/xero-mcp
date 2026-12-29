import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Props } from "../../auth/props";
import { scopesForPreset } from "../../auth/scopes";
import { XeroClient } from "../../xero/client";
import { registerAllTools } from "../register-tools";

const TENANT = "11111111-1111-4111-8111-111111111111";
const A = "22222222-2222-4222-8222-222222222222";
const B = "33333333-3333-4333-8333-333333333333";
const LINES = [{ description: "Test", unit_amount: 10, account_code: "400" }];

type Args = Record<string, unknown>;

/** Real MCP client and server, real XeroClient. Only fetch is faked. */
async function connect(preset: "read" | "readwrite" = "readwrite") {
	const scopes = scopesForPreset(preset).join(" ");
	const session = {
		accessToken: "test-token",
		refreshToken: "test-refresh",
		expiresAt: Date.now() + 3_600_000,
		activeTenantId: TENANT,
		scopes,
	};
	const server = new McpServer({ name: "test", version: "0" });
	registerAllTools(
		server,
		() => new XeroClient({ XERO_CLIENT_ID: "x", XERO_CLIENT_SECRET: "x" }, session),
		() => session as unknown as Props,
		() => {},
	);
	const client = new Client({ name: "test", version: "0" });
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
	return client;
}

/** Tools that always need confirm, with otherwise valid arguments. */
const ALWAYS: [name: string, args: Args][] = [
	["create_bank_transaction", { type: "SPEND", bank_account_id: A, line_items: LINES }],
	["create_bank_transfer", { from_bank_account_id: A, to_bank_account_id: B, amount: 10 }],
	["create_payment", { invoice_id: A, account_id: B, amount: 10 }],
	[
		"create_batch_payment",
		{ account_id: A, date: "2026-01-01", payments: [{ invoice_id: B, amount: 10 }] },
	],
	["allocate_credit_note", { credit_note_id: A, invoice_id: B, amount: 10 }],
	["allocate_overpayment", { overpayment_id: A, invoice_id: B, amount: 10 }],
	["allocate_prepayment", { prepayment_id: A, invoice_id: B, amount: 10 }],
	["email_invoice", { invoice_id: A }],
];

/** Tools that need confirm only for certain statuses. */
const BY_STATUS: [name: string, args: Args][] = [
	["create_invoice", { contact_id: A, line_items: LINES, status: "AUTHORISED" }],
	["create_bill", { contact_id: A, line_items: LINES, status: "AUTHORISED" }],
	[
		"create_credit_note",
		{ type: "ACCRECCREDIT", contact_id: A, line_items: LINES, status: "AUTHORISED" },
	],
	["update_invoice", { invoice_id: A, status: "AUTHORISED" }],
	["update_invoice", { invoice_id: A, status: "VOIDED" }],
	["update_invoice", { invoice_id: A, status: "DELETED" }],
	["update_bill", { invoice_id: A, status: "AUTHORISED" }],
	["update_bill", { invoice_id: A, status: "VOIDED" }],
	["update_bill", { invoice_id: A, status: "DELETED" }],
	["update_bank_transaction", { bank_transaction_id: A, status: "DELETED" }],
];

/** Safe writes that must keep working without confirm. */
const NO_CONFIRM: [name: string, args: Args, status: string][] = [
	["create_invoice", { contact_id: A, line_items: LINES }, "DRAFT"],
	["create_bill", { contact_id: A, line_items: LINES }, "DRAFT"],
	["create_credit_note", { type: "ACCRECCREDIT", contact_id: A, line_items: LINES }, "DRAFT"],
	["update_invoice", { invoice_id: A, status: "SUBMITTED" }, "SUBMITTED"],
];

const label = ([name, args]: [string, Args, ...unknown[]]) =>
	`${name}${args.status ? ` ${args.status}` : ""}`;

describe("write guards", () => {
	const fetchMock = vi.fn();
	beforeEach(() => {
		fetchMock.mockReset();
		fetchMock.mockImplementation(async () => new Response("{}", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);
	});
	afterEach(() => vi.unstubAllGlobals());

	for (const row of [...ALWAYS, ...BY_STATUS]) {
		const [name, args] = row;

		it.each([undefined, false])(`${label(row)} sends nothing when confirm is %s`, async (confirm) => {
			const client = await connect();
			const res = await client.callTool({ name, arguments: { ...args, confirm } });
			expect(fetchMock).not.toHaveBeenCalled();
			expect(res.isError).toBe(true);
			const body = JSON.parse((res.content as { text: string }[])[0].text);
			expect(body.code).toBe("confirmation_required");
		});

		it(`${label(row)} sends one request when confirm is true`, async () => {
			const client = await connect();
			const res = await client.callTool({ name, arguments: { ...args, confirm: true } });
			expect(res.isError).toBeFalsy();
			expect(fetchMock).toHaveBeenCalledTimes(1);
			expect(String(fetchMock.mock.calls[0][1]?.body)).not.toContain("confirm");
		});
	}

	for (const row of NO_CONFIRM) {
		const [name, args, status] = row;
		it(`${label(row)} still works without confirm as ${status}`, async () => {
			const client = await connect();
			const res = await client.callTool({ name, arguments: args });
			expect(res.isError).toBeFalsy();
			expect(fetchMock).toHaveBeenCalledTimes(1);
			expect(String(fetchMock.mock.calls[0][1]?.body)).toContain(`"Status":"${status}"`);
		});
	}

	// Dropping the status field instead would let Zod strip these and post a live transaction.
	it.each(["DRAFT", "DELETED"])("create_bank_transaction rejects status %s", async (status) => {
		const client = await connect();
		const res = await client
			.callTool({
				name: "create_bank_transaction",
				arguments: {
					type: "SPEND",
					bank_account_id: A,
					line_items: LINES,
					status,
					confirm: true,
				},
			})
			.catch(() => ({ isError: true }));
		expect(res.isError).toBe(true);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("does not register guarded tools for a read-only connection", async () => {
		const client = await connect("read");
		const names = (await client.listTools()).tools.map((t) => t.name);
		for (const [name] of [...ALWAYS, ...BY_STATUS]) expect(names).not.toContain(name);
	});
});
