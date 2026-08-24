import { AdapterConfig, UnderwritingRequest, UnderwritingResponse } from '../shared/types';
import { AbstractAdapter } from './base';
import { httpRequest, retry } from '../shared/http';
import { normalizeCarrierResponse } from '../shared/normalization';

interface CorebridgeQuote {
  quoteId?: string;
  applicationId?: string;
  status?: string;
  decision?: string;
  monthlyPremium?: number;
  eAppUrl?: string;
  missingFields?: Array<{ field: string; reason?: string }>;
  errorMessage?: string;
}

export class CorebridgeAdapter extends AbstractAdapter {
  carrier = 'COREBRIDGE' as const;

  constructor(private config: AdapterConfig['corebridge']) {
    super();
    if (!config) {
      throw new Error('Corebridge config is required to initialize this adapter');
    }
  }

  private buildAuthHeader(): Record<string, string> {
    return {
      Authorization: this.config?.tokenHeader
        ? `${this.config!.tokenHeader} ${this.config!.token}`
        : `Bearer ${this.config!.token}`,
    };
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const headers = this.buildAuthHeader();
    const query = { apiversion: this.config!.apiVersion || 'v3.0' };

    return retry(() =>
      httpRequest<T>(`${this.config!.apiBaseUrl}${path}`, {
        method: 'POST',
        headers,
        query,
        body,
      }),
    );
  }

  async quote(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const quote = await this.post<CorebridgeQuote>(this.config?.paths?.quote ?? '/quotes', {
        requestId: input.requestId,
        product: input.coverage.coverageType,
        applicant: input.applicant,
        coverage: input.coverage,
      });
      const normalized = normalizeCarrierResponse(this.carrier, quote, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: quote.quoteId,
        policyId: quote.applicationId,
        eAppUrl: quote.eAppUrl,
        price: { monthly: quote.monthlyPremium, currency: 'USD' },
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: quote,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: { code: 'COREBRIDGE_QUOTE_ERROR', message: err },
      };
    }
  }

  async startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const quote = await this.post<CorebridgeQuote>(this.config?.paths?.startEApp ?? '/eapps/start', {
        requestId: input.requestId,
        source: 'partner_portal',
        applicant: input.applicant,
        coverage: input.coverage,
      });
      const normalized = normalizeCarrierResponse(this.carrier, quote, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: quote.quoteId,
        policyId: quote.applicationId,
        eAppUrl: quote.eAppUrl,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: quote,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: { code: 'COREBRIDGE_EAPP_ERROR', message: err },
      };
    }
  }

  async checkUnderwritingStatus(input: { carrier: any; carrierApplicationId: string; policyId?: string; quoteId?: string; }): Promise<UnderwritingResponse> {
    try {
      const id = input.policyId ?? input.quoteId ?? input.carrierApplicationId;
      const statusPath = (this.config?.paths?.status ?? '/quotes/{id}/status').replace('{id}', encodeURIComponent(id));
      const quote = await this.post<CorebridgeQuote>(statusPath, {
        requestId: input.carrierApplicationId,
      });
      const normalized = normalizeCarrierResponse(this.carrier, quote, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: quote.quoteId,
        policyId: quote.applicationId,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: quote,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: { code: 'COREBRIDGE_STATUS_ERROR', message: err },
      };
    }
  }
}
