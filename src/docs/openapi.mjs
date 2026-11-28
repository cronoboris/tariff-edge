// OpenAPI 3.1 Specification Generator for 1-Click RapidAPI Import & Developer Docs

export function buildOpenApiSpec(baseUrl = 'https://tariff-edge.onrender.com') {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return {
    openapi: '3.1.0',
    info: {
      title: 'TariffEdge Global Customs Duty, FTA & Landed-Cost API',
      version: '1.0.0',
      description:
        'Real-time official customs tariff rates, FTA preferential duty savings, Section 301 / trade-remedy alerts, landed-cost simulation, and multi-origin sourcing arbitrage across US (USITC HTS), UK (HMRC), and EU (TARIC).'
    },
    servers: [{ url: cleanBase, description: 'Production API Server' }],
    components: {
      securitySchemes: {
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key' }
      }
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      '/api/v1/lookup': {
        post: {
          operationId: 'lookupGlobalTariff',
          summary: 'Multi-Jurisdiction Tariff Lookup (US + UK + EU)',
          description: 'Query live official USITC HTS, UK HMRC, and EU TARIC duty rates, VAT, FTA matches, and trade remedy alerts in parallel.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    hsCode: { type: 'string', example: '850760' },
                    query: { type: 'string', example: 'lithium-ion battery' },
                    originCountry: { type: 'string', example: 'KR' },
                    jurisdictions: { type: 'array', items: { type: 'string' }, example: ['US', 'UK', 'EU'] }
                  }
                }
              }
            }
          },
          responses: { '200': { description: 'Unified multi-jurisdiction tariff intelligence JSON' } }
        }
      },
      '/api/v1/landed-cost': {
        post: {
          operationId: 'calculateLandedCost',
          summary: 'Landed-Cost & FTA Savings Calculator',
          description: 'Computes exact FOB/CIF dutiable basis, MFN vs FTA duty, US MPF fee (including FTA waivers), UK/EU import VAT, and unit landed cost.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    hsCode: { type: 'string', example: '850760' },
                    query: { type: 'string', example: 'lithium-ion battery' },
                    originCountry: { type: 'string', example: 'KR' },
                    destination: { type: 'string', enum: ['US', 'UK', 'EU'], example: 'US' },
                    customsValueUsd: { type: 'number', example: 100000 },
                    freightUsd: { type: 'number', example: 4500 },
                    insuranceUsd: { type: 'number', example: 300 },
                    quantity: { type: 'integer', example: 1000 }
                  }
                }
              }
            }
          },
          responses: { '200': { description: 'Complete landed-cost and FTA savings breakdown' } }
        }
      },
      '/api/v1/sourcing-arbitrage': {
        post: {
          operationId: 'analyzeSourcingArbitrage',
          summary: 'Multi-Origin Sourcing Arbitrage Optimizer',
          description: 'Ranks candidate origin countries (e.g. CN, VN, KR, MX, DE, JP) by total landed cost and trade-remedy risk, quantifying projected annual tariff savings.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    hsCode: { type: 'string', example: '850760' },
                    query: { type: 'string', example: 'lithium-ion battery' },
                    destination: { type: 'string', enum: ['US', 'UK', 'EU'], example: 'US' },
                    origins: { type: 'array', items: { type: 'string' }, example: ['CN', 'VN', 'KR', 'MX', 'DE', 'JP'] },
                    customsValueUsd: { type: 'number', example: 100000 },
                    freightUsd: { type: 'number', example: 4500 },
                    shipmentsPerYear: { type: 'integer', example: 12 }
                  }
                }
              }
            }
          },
          responses: { '200': { description: 'Ranked sourcing arbitrage report with annualized savings' } }
        }
      },
      '/api/v1/batch-audit': {
        post: {
          operationId: 'batchAuditSkus',
          summary: 'Batch SKU Compliance & Duty Exposure Audit (JSON or CSV)',
          description: 'Audits up to 50 SKUs in parallel. Append ?format=csv to download an executive spreadsheet directly.',
          parameters: [
            {
              name: 'format',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['json', 'csv'] }
            }
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['skus'],
                  properties: {
                    destination: { type: 'string', example: 'US' },
                    defaultOrigin: { type: 'string', example: 'CN' },
                    skus: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          skuId: { type: 'string', example: 'SKU-001' },
                          hsCode: { type: 'string', example: '850760' },
                          originCountry: { type: 'string', example: 'KR' },
                          customsValueUsd: { type: 'number', example: 100000 }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          responses: { '200': { description: 'Portfolio duty exposure & FTA savings report' } }
        }
      }
    }
  };
}
