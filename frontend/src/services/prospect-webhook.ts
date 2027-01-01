import type { BusinessSignal, ProspectInput, ResearchCollectionResult, SignalExtractionResult } from '../../../shared/contracts';

export interface ProspectWebhookSuccess {
  success: true;
  run_id: string;
  status: string;
  prospect: ProspectInput;
  current_stage: string;
  message: string;
  created_at: string;
  research?: ResearchCollectionResult;
  signals?: BusinessSignal[];
  signalExtraction?: SignalExtractionResult;
}

export interface ProspectWebhookValidationError {
  success: false;
  run_id: null;
  status: 'failed';
  prospect: null;
  current_stage: string;
  message: string;
  created_at: string;
  errors: Array<{ code: string; field?: string; message: string }>;
}

export class ProspectWebhookError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details: ProspectWebhookValidationError | null = null,
  ) {
    super(message);
    this.name = 'ProspectWebhookError';
  }
}

export async function submitProspectToWebhook(input: ProspectInput): Promise<ProspectWebhookSuccess> {
  const webhookUrl = process.env.NEXT_PUBLIC_N8N_M4_WEBHOOK_URL?.trim()
    || process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL?.trim();

  if (!webhookUrl) {
    throw new ProspectWebhookError('Webhook URL is not configured. Set NEXT_PUBLIC_N8N_M4_WEBHOOK_URL first, and NEXT_PUBLIC_N8N_WEBHOOK_URL as a fallback.', 0);
  }

  const payload: ProspectInput = {
    prospectName: input.prospectName.trim(),
    jobDesignation: input.jobDesignation.trim(),
    companyName: input.companyName.trim(),
    productOrService: input.productOrService.trim(),
    valueProposition: input.valueProposition.trim(),
    ...(input.companyWebsite?.trim() ? { companyWebsite: input.companyWebsite.trim() } : {}),
  };

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const body = await response.json().catch(() => null) as ProspectWebhookSuccess | ProspectWebhookValidationError | null;

    if (!response.ok || !body || body.success !== true) {
      const detail = body && body.success === false ? body : null;
      throw new ProspectWebhookError(
        detail?.message ?? `n8n returned HTTP ${response.status}.`,
        response.status,
        detail,
      );
    }

    return body;
  } catch (error) {
    if (error instanceof ProspectWebhookError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ProspectWebhookError('The n8n request timed out. Please try again.', 408);
    }
    throw new ProspectWebhookError('Unable to reach n8n. Check the connection and try again.', 0);
  } finally {
    window.clearTimeout(timeout);
  }
}
