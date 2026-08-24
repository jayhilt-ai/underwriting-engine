export type CarrierCode =
  | 'INSTABRAIN'
  | 'ETHOS'
  | 'CHUBB'
  | 'COREBRIDGE'
  | 'PORTAL_FALLBACK';

export type DecisionStatus =
  | 'APPROVED'
  | 'PENDING'
  | 'NEEDS_MORE_INFO'
  | 'DECLINED'
  | 'NOT_SUPPORTED'
  | 'ERROR';

export type ProductType = 'term' | 'pure_term' | 'final_expense' | 'a_and_i' | 'universal_life' | 'variable' | string;

export interface Applicant {
  firstName: string;
  lastName: string;
  dob: string; // YYYY-MM-DD
  gender?: 'M' | 'F' | 'X' | string;
  state: string;
  zip?: string;
  smokingStatus?: 'smoker' | 'non-smoker' | 'unknown';
  heightInInches?: number;
  weightInLbs?: number;
}

export interface Coverage {
  amount: number;
  termYears?: number;
  coverageType: ProductType;
  premiumMode?: 'monthly' | 'quarterly' | 'semi_annual' | 'annual';
}

export interface UnderwritingRequest {
  requestId: string;
  applicant: Applicant;
  coverage: Coverage;
  carrier: CarrierCode;
  email?: string;
  phone?: string;
  occupation?: string;
  annualIncome?: number;
  beneficiaryName?: string;
  metadata?: Record<string, unknown>;
}

export interface UnderwritingRequiredField {
  field: string;
  reason?: string;
}

export interface UnderwritingResponse {
  carrier: CarrierCode;
  decision: DecisionStatus;
  policyId?: string;
  quoteId?: string;
  eAppUrl?: string;
  price?: {
    monthly?: number;
    annual?: number;
    currency: string;
  };
  requiredFields?: UnderwritingRequiredField[];
  requiredFieldsRaw?: unknown[];
  notes?: string[];
  raw?: unknown;
  traceId?: string;
  error?: {
    code: string;
    message: string;
  };
}

export interface UnderwritingAdapter {
  carrier: CarrierCode;
  quote(input: UnderwritingRequest): Promise<UnderwritingResponse>;
  startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse>;
  checkUnderwritingStatus(input: {
    carrier: CarrierCode;
    carrierApplicationId: string;
    policyId?: string;
    quoteId?: string;
  }): Promise<UnderwritingResponse>;
}

export interface AdapterConfig {
  instabrain?: {
    tokenUrl: string;
    apiBaseUrl: string;
    clientId: string;
    clientSecret: string;
    productMap?: Record<string, string>;
    paths?: {
      auth?: string;
      quote?: string;
      startEApp?: string;
      status?: string;
    };
  };
  ethos?: {
    apiBaseUrl: string;
    authUrl?: string;
    clientId: string;
    clientSecret: string;
    clientTag?: string;
    paths?: {
      quote?: string;
      startEApp?: string;
      status?: string;
    };
  };
  chubb?: {
    apiBaseUrl: string;
    oauthClientId: string;
    oauthClientSecret: string;
    oauthUrl?: string;
    partnerId?: string;
    paths?: {
      quote?: string;
      startEApp?: string;
      status?: string;
    };
  };
  corebridge?: {
    apiBaseUrl: string;
    tokenHeader?: string;
    token: string;
    apiVersion: string;
    paths?: {
      quote?: string;
      startEApp?: string;
      status?: string;
    };
  };
}
