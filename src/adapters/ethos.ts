import { AdapterConfig, UnderwritingRequest, UnderwritingResponse } from '../shared/types';
import { AbstractAdapter } from './base';
import { httpRequest, retry } from '../shared/http';
import { normalizeCarrierResponse } from '../shared/normalization';

interface EthosAuthResponse {
  access_token: string;
  expires_in: number;
}

interface EthosQuoteResponse {
  id?: string;
  status?: string;
  rate?: number;
  decision?: string;
  quoteId?: string;
  applicationId?: string;
  quoteUrl?: string;
  missingFields?: string[];
}

export class EthosAdapter extends AbstractAdapter {
  carrier = 'ETHOS' as const;
  private token?: { value: string; expiresAtMs: number };

  constructor(private config: AdapterConfig['ethos']) {
    super();
    if (!config) {
      throw new Error('Ethos config is required to initialize this adapter');
    }
  }

  private async getToken(): Promise<string> {
    if (this.token && this.token.expiresAtMs > Date.now() + 60_000) return this.token.value;

    const authUrl =
      this.config?.authUrl ??
      `${this.config!.apiBaseUrl.replace(/\/$/, '')}/oauth/token`;
    const tokenRes = await retry(() =>
      httpRequest<EthosAuthResponse>(authUrl, {
        method: 'POST',
        body: {
          grant_type: 'client_credentials',
          client_id: this.config!.clientId,
          client_secret: this.config!.clientSecret,
        },
      }),
    );

    this.token = {
      value: tokenRes.access_token,
      expiresAtMs: Date.now() + tokenRes.expires_in * 1000,
    };
    return this.token.value;
  }

  private async apiPost<T>(path: string, body: unknown): Promise<T> {
    const token = await this.getToken();
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (this.config!.clientTag) {
      headers['X-Ethos-Client'] = this.config!.clientTag;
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
      const result = await this.apiPost<EthosQuoteResponse>(this.config?.paths?.quote ?? '/v1/quotes', {
        requestId: input.requestId,
        productCode: input.coverage.coverageType,
        coverageAmount: input.coverage.amount,
        termYears: input.coverage.termYears,
        applicant: input.applicant,
      });
      const normalized = normalizeCarrierResponse(this.carrier, result, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: result.quoteId ?? result.id,
        policyId: result.applicationId,
        eAppUrl: result.quoteUrl,
        price: { monthly: result.rate, currency: 'USD' },
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: result,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: { code: 'ETHOS_QUOTE_ERROR', message: err },
      };
    }
  }

  async startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const result = await this.apiPost<EthosQuoteResponse>(this.config?.paths?.startEApp ?? '/v1/eapp', {
        requestId: input.requestId,
        application: input,
      });
      const normalized = normalizeCarrierResponse(this.carrier, result, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: result.quoteId ?? result.id,
        policyId: result.applicationId,
        eAppUrl: result.quoteUrl,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: result,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: { code: 'ETHOS_EAPP_ERROR', message: err },
      };
    }
  }

  async checkUnderwritingStatus(input: { carrier: any; carrierApplicationId: string; policyId?: string; quoteId?: string; }): Promise<UnderwritingResponse> {
    try {
      const id = input.policyId ?? input.quoteId ?? input.carrierApplicationId;
      const token = await this.getToken();
      const statusPath = this.config?.paths?.status ?? `/v1/applications/${encodeURIComponent(id)}/status`;
      const result = await retry(() => httpRequest<EthosQuoteResponse>(`${this.config!.apiBaseUrl}${statusPath}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(this.config!.clientTag ? { 'X-Ethos-Client': this.config!.clientTag } : {}),
        },
      }));

      const normalized = normalizeCarrierResponse(this.carrier, result, 'ERROR');
      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: result.quoteId,
        policyId: result.applicationId ?? input.policyId,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: result,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: { code: 'ETHOS_STATUS_ERROR', message: err },
      };
    }
  }
}
