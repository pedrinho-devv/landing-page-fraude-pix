import type { LeadFormData } from "./lead-schema";

// Web3Forms access keys are public form identifiers, not secret API tokens.
export const WEB3FORMS_ACCESS_KEY = "7a0d2aa9-30ac-47b1-9ffa-e4ab865b4413";
export const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
export const CONFIRMATION_KEY = "web3forms-confirmed-lead";

export function web3FormsPayload(data: LeadFormData) {
  return {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: "Nova solicitação de análise — Fraude via Pix",
    from_name: "Site Dr. Ronney Menezes",
    name: data.fullName,
    phone: data.phone,
    ...(data.email ? { email: data.email } : {}),
    message: [
      `Nome: ${data.fullName}`,
      `WhatsApp: ${data.phone}`,
      `Empresa: ${data.companyName}`,
      `Vínculo com a empresa: ${data.companyRole}`,
      `Prejuízo aproximado: ${data.lossRange}`,
      `Comunicação ao banco: ${data.bankContacted}`,
    ].join("\n"),
  };
}

type DeliveryErrorCategory = "validation" | "network" | "server" | "rate_limit";

export class Web3FormsDeliveryError extends Error {
  constructor(
    public readonly category: DeliveryErrorCategory,
    public readonly status?: number,
  ) {
    super("Não foi possível confirmar o envio da solicitação.");
  }
}

export async function sendToWeb3Forms(data: LeadFormData, fetcher: typeof fetch = fetch) {
  if (data.website_trap) throw new Web3FormsDeliveryError("validation");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetcher(WEB3FORMS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(web3FormsPayload(data)),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Web3FormsDeliveryError(response.status === 429 ? "rate_limit" : "server", response.status);
    }
    const result = await response.json().catch(() => null);
    if (result?.success !== true) {
      throw new Web3FormsDeliveryError("server", response.status);
    }
  } catch (cause) {
    if (cause instanceof Web3FormsDeliveryError) throw cause;
    throw new Web3FormsDeliveryError("network");
  } finally {
    clearTimeout(timeout);
  }
}
