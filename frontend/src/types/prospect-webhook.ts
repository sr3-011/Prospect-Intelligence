import type { ProspectWebhookSuccess, ProspectWebhookValidationError } from '@/services/prospect-webhook';

export type ProspectSubmissionResult =
  | { state: 'success'; response: ProspectWebhookSuccess }
  | { state: 'error'; message: string; details: ProspectWebhookValidationError | null };
