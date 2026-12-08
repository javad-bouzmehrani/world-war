import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe("pages", () => {
	it("serves the game page on / (unit style)", async () => {
		const request = new IncomingRequest("http://example.com/");
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toContain("text/html");
		expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'self'");

		const html = await response.text();
		expect(html).toContain('dir="rtl"');
		expect(html).toContain("ورود با کد رفرال");
	});

	it("serves the game page on / (integration style)", async () => {
		const response = await SELF.fetch("https://example.com");

		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain("کشورت را بساز، همین امشب حمله کن.");
		expect(html).toContain('data-tab="command"');
		expect(html).toContain('data-tab="shop"');
	});

	it("serves the admin panel on /admin", async () => {
		const response = await SELF.fetch("https://example.com/admin");

		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain("پنل ادمین");
		expect(html).toContain('name="robots" content="noindex, nofollow"');
	});

	it("keeps a JSON 404 for unknown paths", async () => {
		const response = await SELF.fetch("https://example.com/nope");

		expect(response.status).toBe(404);
		const body = (await response.json()) as { error: { code: string } };
		expect(body.error.code).toBe("not_found");
	});
});
