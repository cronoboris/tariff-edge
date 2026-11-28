// Native Model Context Protocol (MCP) JSON-RPC 2.0 Handler over HTTP (/mcp)
// Allows Claude, Cursor, Antigravity, and enterprise AI agents to call TariffEdge tools directly.

import {
  lookupTariff,
  calculateLandedCost,
  analyzeSourcingArbitrage,
  batchAuditSkus
} from '../core/engine.mjs';

export const MCP_TOOLS = [
  {
    name: 'lookup_global_tariff',
    description: 'Query live official US (USITC HTS), UK (HMRC), and EU (TARIC) customs tariff rates, FTA preferential rates, and Section 301/anti-dumping trade remedy alerts in parallel.',
    inputSchema: {
      type: 'object',
      properties: {
        hsCode: { type: 'string', description: '4 to 10-digit HS/HTS code, e.g. 850760' },
        query: { type: 'string', description: 'Product keyword if HS code is unknown, e.g. lithium-ion battery' },
        originCountry: { type: 'string', description: 'ISO-2 origin country code (default CN)', default: 'CN' },
        jurisdictions: { type: 'array', items: { type: 'string' }, default: ['US', 'UK', 'EU'] }
      }
    }
  },
  {
    name: 'calculate_landed_cost',
    description: 'Calculate exact FOB/CIF customs duty, US MPF fee, UK/EU import VAT, FTA dollar savings, and unit landed cost for an international shipment.',
    inputSchema: {
      type: 'object',
      properties: {
        hsCode: { type: 'string' },
        query: { type: 'string' },
        originCountry: { type: 'string', default: 'CN' },
        destination: { type: 'string', enum: ['US', 'UK', 'EU'], default: 'US' },
        customsValueUsd: { type: 'number', default: 50000 },
        freightUsd: { type: 'number', default: 3500 },
        insuranceUsd: { type: 'number', default: 250 },
        quantity: { type: 'integer', default: 1000 }
      }
    }
  },
  {
    name: 'analyze_sourcing_arbitrage',
    description: 'Compare importing a product across multiple origin countries (e.g. CN, VN, KR, MX, DE, JP) to identify the lowest landed-cost country and projected annual tariff savings.',
    inputSchema: {
      type: 'object',
      properties: {
        hsCode: { type: 'string' },
        query: { type: 'string' },
        destination: { type: 'string', enum: ['US', 'UK', 'EU'], default: 'US' },
        origins: { type: 'array', items: { type: 'string' }, default: ['CN', 'VN', 'KR', 'MX', 'DE', 'JP'] },
        customsValueUsd: { type: 'number', default: 100000 },
        freightUsd: { type: 'number', default: 4500 },
        quantity: { type: 'integer', default: 1000 },
        shipmentsPerYear: { type: 'integer', default: 12 }
      }
    }
  },
  {
    name: 'batch_audit_skus',
    description: 'Audit up to 50 SKUs in a single call to quantify total duty exposure, FTA savings opportunities, and high-risk trade remedy alerts.',
    inputSchema: {
      type: 'object',
      properties: {
        destination: { type: 'string', enum: ['US', 'UK', 'EU'], default: 'US' },
        defaultOrigin: { type: 'string', default: 'CN' },
        skus: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              skuId: { type: 'string' },
              hsCode: { type: 'string' },
              query: { type: 'string' },
              originCountry: { type: 'string' },
              customsValueUsd: { type: 'number' }
            }
          }
        }
      },
      required: ['skus']
    }
  }
];

export async function handleMcpRpc(body) {
  const { id = null, method, params = {} } = body || {};

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'tariff-edge-mcp', version: '1.0.0' }
      }
    };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments || {};
    let data;
    try {
      if (toolName === 'lookup_global_tariff') data = await lookupTariff(args);
      else if (toolName === 'calculate_landed_cost') data = await calculateLandedCost(args);
      else if (toolName === 'analyze_sourcing_arbitrage') data = await analyzeSourcingArbitrage(args);
      else if (toolName === 'batch_audit_skus') data = await batchAuditSkus(args);
      else {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` }
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data
        }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err.message }
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Unsupported MCP method: ${method}` }
  };
}
