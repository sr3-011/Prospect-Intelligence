export interface SampleRun {
  runId: string;
  company: string;
  prospect: string;
  status: 'Completed' | 'Review ready' | 'Needs review';
  timestamp: string;
}
