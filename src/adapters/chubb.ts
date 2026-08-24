import { AdapterConfig, UnderwritingRequest, UnderwritingResponse } from '../shared/types';
import { AbstractAdapter } from './base';
import { httpRequest, retry } from '../shared/http';
import { normalizeCarrierResponse } from '../shared/normalization';

interface ChubbToken {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface ChubbQuote {
  id?: string;
  status?: string;
  decision?: string;
  monthlyPremium?: number;
  quoteId?: string;
  applicationId?: string;
  quoteUrl?: string;
  missingRequirements?: Array<{ code: string; message?: string }>;
}

export class ChubbAdapter extends AbstractAdapter {
  carrier = 'CHUBB' as const;
  private token?: { value: string; expiresAtMs: number };

  constructor(private config: AdapterConfig['chubb']) {
    super();
    if (!config) {
      throw new Error('Chubb config is required to initialize this adapter');
    }
  }

  private async getAccessToken(): Promise<string> {
    if (this.token && this.token.expiresAtMs > Date.now() + 60_000) return this.token.value;

    const tokenRes = await retry(() =>
      httpRequest<ChubbToken>(this.config!.oauthUrl ?? `${this.config!.apiBaseUrl}/oauth/token`, {
        method: 'POST',
        body: {
          grant_type: 'client_credentials',
          client_id: this.config!.oauthClientId,
          client_secret: this.config!.oauthClientSecret,
        },
      }),
    );

    const expiry = Date.now() + tokenRes.expires_in * 1000;
    this.token = { value: tokenRes.access_token, expiresAtMs: expiry };
    return this.token.value;
  }

  private async apiPost<T>(path: string, body: unknown): Promise<T> {
    const token = await this.getAccessToken();
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    if (this.config!.partnerId) {
      headers['X-Partner-ID'] = this.config!.partnerId;
    }

    return retry(() =>
      httpRequest<T>(`${this.config!.apiBaseUrl}${path}`, {
        method: 'POST',
        headers,
        body,
      }),
    );
  }

  async quote(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const quote = await this.apiPost<ChubbQuote>(this.config?.paths?.quote ?? '/v1/quotes', {
        requestId: input.requestId,
        quoteType: 'underwriting',
        applicant: input.applicant,
        coverage: input.coverage,
      });
      const normalized = normalizeCarrierResponse(this.carrier, quote, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: quote.quoteId ?? quote.id,
        policyId: quote.applicationId,
        eAppUrl: quote.quoteUrl,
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
        error: {
          code: 'CHUBB_QUOTE_ERROR',
          message: err,
        },
      };
    }
  }

  async startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const quote = await this.apiPost<ChubbQuote>(this.config?.paths?.startEApp ?? '/v1/eapp/start', {
        requestId: input.requestId,
        applicant: input.applicant,
        coverage: input.coverage,
      });
      const normalized = normalizeCarrierResponse(this.carrier, quote, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: quote.quoteId ?? quote.id,
        policyId: quote.applicationId,
        eAppUrl: quote.quoteUrl,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: quote,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: {
          code: 'CHUBB_EAPP_ERROR',
          message: err,
        },
      };
    }
  }

  async checkUnderwritingStatus(input: { carrier: any; carrierApplicationId: string; policyId?: string; quoteId?: string; }): Promise<UnderwritingResponse> {
    try {
      const id = input.policyId ?? input.quoteId ?? input.carrierApplicationId;
      const token = await this.getAccessToken();
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
      if (this.config!.partnerId) {
        headers['X-Partner-ID'] = this.config!.partnerId;
      }

      const quote = await retry(() =>
        httpRequest<ChubbQuote>(`${this.config!.apiBaseUrl}${(this.config?.paths?.status ?? '/v1/applications/{id}/status').replace('{id}', encodeURIComponent(id))}`, {
          method: 'GET',
          headers,
        }),
      );
      const normalized = normalizeCarrierResponse(this.carrier, quote, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: quote.quoteId,
        policyId: quote.applicationId ?? input.policyId,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: quote,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: {
          code: 'CHUBB_STATUS_ERROR',
          message: err,
        },
      };
    }
  }
}
