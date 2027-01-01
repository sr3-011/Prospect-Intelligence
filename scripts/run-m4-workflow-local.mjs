/**
 * Runs the exported Milestone 4 n8n workflow on this computer, for demos without a deployed M4 webhook.
 * It executes the code nodes from the export as they are and makes the same public, free HTTP requests.
 * It supports only the node types that workflow uses and listens on 127.0.0.1 only.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const workflowPath = fileURLToPath(new URL('../n8n/workflows/Zamp Prospect Intelligence - Milestone 4 Integrated.json', import.meta.url));
const workflow = JSON.parse(readFileSync(workflowPath, 'utf8'));
const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));
const port = Number(process.env.M4_LOCAL_PORT ?? 5679);

const trigger = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.webhook');
const webhookPath = `/webhook/${trigger.parameters.path}`;

/** Evaluates an n8n "={{ expression }}" parameter; plain values pass through. */
function evaluate(value, $json) {
  const expression = typeof value === 'string' && value.match(/^=\{\{([\s\S]*)\}\}$/);
  return expression ? new Function('$json', `return (${expression[1]});`)($json) : value;
}

async function request(node, $json) {
  try {
    const response = await fetch(evaluate(node.parameters.url, $json), {
      signal: AbortSignal.timeout(node.parameters.options?.timeout ?? 15000),
    });
    const data = await response.text();
    // Without "full response" n8n passes on only the body, so an HTTP error is reported as a failed request here.
    return response.ok ? { data } : { statusCode: response.status, error: `HTTP ${response.status}` };
  } catch (error) {
    // Mirrors onError: continueRegularOutput.
    return { statusCode: 599, error: error.message };
  }
}

export async function runWorkflow(body) {
  const outputs = new Map();
  const $ = (name) => ({ first: () => ({ json: outputs.get(name) }) });
  let name = trigger.name;
  let $json = { body };

  for (let steps = 0; steps < 50; steps += 1) {
    const node = nodes.get(name);
    let branch = 0;
    if (node.type === 'n8n-nodes-base.code') {
      // URL is hidden because n8n's Code node sandbox does not provide it.
      const result = await new Function('$json', '$', 'URL', 'URLSearchParams', `return (async () => {${node.parameters.jsCode}\n})();`)($json, $);
      $json = result[0].json;
    } else if (node.type === 'n8n-nodes-base.if') {
      branch = evaluate(node.parameters.conditions.conditions[0].leftValue, $json) === true ? 0 : 1;
    } else if (node.type === 'n8n-nodes-base.httpRequest') {
      $json = await request(node, $json);
    } else if (node.type === 'n8n-nodes-base.respondToWebhook') {
      return { status: node.parameters.options?.responseCode ?? 200, body: $json };
    } else if (node.type !== 'n8n-nodes-base.webhook') {
      throw new Error(`Unsupported node type: ${node.type}`);
    }
    outputs.set(name, $json);
    name = workflow.connections[name]?.main[branch]?.[0]?.node;
    if (!name) throw new Error('The workflow ended without a response node.');
  }
  throw new Error('The workflow exceeded its step limit.');
}

createServer(async (incoming, outgoing) => {
  const send = (status, body) => {
    outgoing.writeHead(status, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    });
    outgoing.end(body === undefined ? undefined : JSON.stringify(body));
  };
  if (incoming.method === 'OPTIONS') return send(204);
  if (incoming.method !== 'POST' || incoming.url !== webhookPath) return send(404, { success: false, message: 'Not found.' });
  try {
    let raw = '';
    for await (const chunk of incoming) {
      raw += chunk;
      if (raw.length > 100_000) return send(413, { success: false, message: 'Request is too large.' });
    }
    const result = await runWorkflow(JSON.parse(raw));
    console.log(`${result.body.run_id ?? 'rejected'}: research ${result.body.research?.status ?? 'n/a'}, signals ${result.body.signals?.length ?? 0}`);
    return send(result.status, result.body);
  } catch (error) {
    console.error(error);
    return send(500, { success: false, message: 'Local workflow execution failed.' });
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Milestone 4 workflow: http://127.0.0.1:${port}${webhookPath}`);
});
