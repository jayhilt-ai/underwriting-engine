import { AdapterConfig, UnderwritingRequest, UnderwritingResponse } from '../shared/types';
import { AbstractAdapter } from './base';
import { httpRequest, retry } from '../shared/http';
import { normalizeCarrierResponse } from '../shared/normalization';

interface InstaAuthResponse {
  token: string;
  expiresInMinutes?: number;
}

interface InstaQuoteResponse {
  quoteResponseId?: string;
  premium?: number;
  quoteAmount?: number;
  monthlyPremium?: number;
  status?: string;
  applicationId?: string;
  eAppUrl?: string;
  agentLink?: string;
  applicantLink?: string;
  eAppAgentLink?: string;
  requiredFields?: Array<{ field: string; reason?: string }>;
  isDeclined?: boolean;
  isQuoteChanged?: boolean;
}

export class InstaBrainAdapter extends AbstractAdapter {
  carrier = 'INSTABRAIN' as const;

  private token?: { value: string; expiresAtMs: number };

  constructor(private config: AdapterConfig['instabrain']) {
    super();
    if (!config) {
      throw new Error('InstaBrain config is required to initialize this adapter');
    }
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.token && this.token.expiresAtMs > now + 30_000) {
      return this.token.value;
    }

    const auth = await retry(async () => {
      const endpoint =
        this.config!.paths?.auth ?? `${this.config!.tokenUrl.replace(/\/$/, '')}/auth/token`;
      const res = await httpRequest<InstaAuthResponse>(endpoint, {
        method: 'POST',
        body: {
          clientId: this.config!.clientId,
          clientSecret: this.config!.clientSecret,
        },
      });
      return res;
    });

    const expiresAtMs = now + ((auth.expiresInMinutes ?? 30) * 60_000);
    this.token = { value: auth.token, expiresAtMs };
    return auth.token;
  }

  private async requestWithAuth<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const token = await this.getAccessToken();
    return retry(() => {
      const options: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: unknown } = {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };
      if (body && method === 'POST') {
        options.body = body;
      }

      return httpRequest<T>(`${this.config!.apiBaseUrl}${path}`, options);
    });
  }

  private async postWithAuth<T>(path: string, body: unknown): Promise<T> {
    return this.requestWithAuth<T>('POST', path, body);
  }

  private async getWithAuth<T>(path: string): Promise<T> {
    return this.requestWithAuth<T>('GET', path);
  }

  async quote(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const payload = {
        quoteInput: {
          firstName: input.applicant.firstName,
          lastName: input.applicant.lastName,
          dob: input.applicant.dob,
          state: input.applicant.state,
          coverageAmount: input.coverage.amount,
          termYears: input.coverage.termYears,
          product: input.coverage.coverageType,
          premiumMode: input.coverage.premiumMode,
          smokingStatus: input.applicant.smokingStatus,
          requestId: input.requestId,
        },
      };

      const result = await this.postWithAuth<InstaQuoteResponse>(
        this.config?.paths?.quote ?? '/api/ThirdPartyIbGigdbQuote/get',
        payload,
      );
      const normalized = normalizeCarrierResponse(this.carrier, result, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: result.quoteResponseId,
        policyId: result.applicationId,
        eAppUrl: result.eAppUrl,
        price: {
          monthly: result.monthlyPremium ?? result.premium ?? result.quoteAmount,
          currency: 'USD',
        },
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: {
          ...result,
          isDeclined: result.isDeclined,
          isQuoteChanged: result.isQuoteChanged,
        },
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: {
          code: 'INSTABRAIN_QUOTE_ERROR',
          message: err,
        },
      };
    }
  }

  async startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    try {
      const endpoint = this.config?.paths?.startEApp ?? '/api/ThirdPartyGigdbApplication/start-application';
      const result = await this.postWithAuth<InstaQuoteResponse>(endpoint, {
        quoteRequest: {
          ...input,
          requestId: input.requestId,
        },
      });
      const normalized = normalizeCarrierResponse(this.carrier, result, 'ERROR');

      return {
        carrier: this.carrier,
        decision: normalized.decision,
        quoteId: result.quoteResponseId,
        policyId: result.applicationId,
        eAppUrl: result.eAppUrl || result.agentLink || result.applicantLink || result.eAppAgentLink,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: {
          ...result,
          isDeclined: result.isDeclined,
          isQuoteChanged: result.isQuoteChanged,
        },
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: {
          code: 'INSTABRAIN_EAPP_ERROR',
          message: err,
        },
      };
    }
  }

  async checkUnderwritingStatus(input: { carrier: any; carrierApplicationId: string; policyId?: string; quoteId?: string; }): Promise<UnderwritingResponse> {
    try {
      const appId = input.policyId ?? input.quoteId ?? input.carrierApplicationId;
      const statusPath =
        this.config?.paths?.status ??
        `/api/ThirdPartyFinalExpenseApplication/get-application-status?applicationId=${encodeURIComponent(
          appId,
        )}`;
      const result = await this.getWithAuth<InstaQuoteResponse>(statusPath);
      const normalized = normalizeCarrierResponse(this.carrier, result, 'ERROR');
      return {
        carrier: this.carrier,
        decision: normalized.decision,
        policyId: result.applicationId,
        quoteId: result.quoteResponseId,
        requiredFields: normalized.requiredFields,
        requiredFieldsRaw: normalized.requiredFieldsRaw,
        raw: result,
      };
    } catch (error) {
      const err = error instanceof Error ? error.message : 'Unknown error';
      return {
        carrier: this.carrier,
        decision: 'ERROR',
        error: {
          code: 'INSTABRAIN_STATUS_ERROR',
          message: err,
        },
      };
    }
  }
}
