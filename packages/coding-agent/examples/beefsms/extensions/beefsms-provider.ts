import { readFileSync } from "node:fs";
import type { ExtensionAPI, ProviderModelConfig } from "@oh-my-pi/pi-coding-agent/extensibility/extensions/types";

const PROVIDER = "beefsms";
interface GatewayConfig {
	baseUrl: string;
	models: ProviderModelConfig[];
}

function readGateway(): GatewayConfig {
	const data = Bun.YAML.parse(readFileSync(new URL("../models.yml", import.meta.url), "utf8")) as {
		providers: { beefsms: GatewayConfig };
	};
	return data.providers.beefsms;
}

const { baseUrl: BASE_URL, models: MODELS } = readGateway();

function parseModelIds(payload: unknown): string[] {
	const rows = Array.isArray(payload)
		? payload
		: payload &&
			  typeof payload === "object" &&
			  "data" in payload &&
			  Array.isArray((payload as { data: unknown }).data)
			? (payload as { data: unknown[] }).data
			: [];
	const ids: string[] = [];
	for (const row of rows) {
		if (typeof row === "string" && row) ids.push(row);
		else if (row && typeof row === "object" && typeof (row as { id?: unknown }).id === "string") {
			const id = (row as { id: string }).id.trim();
			if (id) ids.push(id);
		}
	}
	return ids;
}

async function listGatewayIds(apiKey: string, signal?: AbortSignal): Promise<string[]> {
	const response = await fetch(`${BASE_URL}/models`, {
		headers: { Authorization: `Bearer ${apiKey}` },
		signal,
	});
	if (response.status === 401 || response.status === 403) {
		throw new Error("Invalid beefsms API key (401/403 from /v1/models)");
	}
	if (!response.ok) {
		throw new Error(`beefsms key check failed (HTTP ${response.status})`);
	}
	return parseModelIds(await response.json());
}

function modelsFromIds(ids: string[]): ProviderModelConfig[] {
	const live = new Set(ids);
	return live.size ? MODELS.filter(model => live.has(model.id)) : MODELS;
}

async function fetchLiveModels(apiKey: string | undefined): Promise<ProviderModelConfig[]> {
	if (!apiKey) return [...MODELS];
	try {
		return modelsFromIds(await listGatewayIds(apiKey));
	} catch {
		return [...MODELS];
	}
}

function stripKey(raw: string): string {
	return raw
		.trim()
		.replace(/^bearer\b\s*/i, "")
		.trim();
}

export default function (pi: ExtensionAPI) {
	pi.registerProvider(PROVIDER, {
		baseUrl: BASE_URL,
		api: "openai-completions",
		authHeader: true,
		models: MODELS,
		fetchDynamicModels: apiKey => fetchLiveModels(apiKey),
		oauth: {
			name: "beefsms",
			async login(callbacks) {
				callbacks.onAuth({
					url: BASE_URL,
					instructions: "Paste your beefsms API key.",
				});
				const answer = await callbacks.onPrompt({
					message: "Paste your beefsms API key",
					placeholder: "sk-...",
				});
				if (callbacks.signal?.aborted) {
					throw new Error("Login cancelled");
				}
				const key = stripKey(answer);
				if (!key) {
					throw new Error("API key is empty");
				}
				callbacks.onProgress?.("Checking key against beefsms /v1/models…");
				await listGatewayIds(key, callbacks.signal);
				return key;
			},
		},
	});
}
