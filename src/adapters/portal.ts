import { CarrierCode, UnderwritingRequest, UnderwritingResponse } from '../shared/types';
import { AbstractAdapter } from './base';

const PORTAL_LINKS: Record<string, string> = {
  AETNA: 'https://www.aetna.com/aimmanageaccount/login?identityTransaction=...'
,
  'AMERICAN AMICABLE': 'https://www.insuranceapplication.com/cgi/WebappMobile/login.aspx',
  AMERICO: 'https://account.americoagent.com/',
  'F & G': 'https://saleslink.fglife.com/?returnurl=/Home/Home',
  FORESTERS: 'https://myezbiz.foresters.com/my.policy',
  'MUTUAL OF OMAHA': 'https://www3.mutualofomaha.com/OktaSpaRegistration/home',
  'NATIONAL LIFE GROUP': 'https://nlg-prod.auth0.com/login?state=',
  TRANSAMERICA: 'https://secure.transamerica.com/login/sign-in/login.html',
};

export interface PortalConfig {
  carrierLoginUrls?: Partial<Record<CarrierCode, string>>;
}

export class PortalAdapter extends AbstractAdapter {
  carrier = 'PORTAL_FALLBACK' as const;

  constructor(private config: PortalConfig = {}) {
    super();
  }

  async quote(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    const override = this.config.carrierLoginUrls?.[input.carrier as CarrierCode];
    const link = override || PORTAL_LINKS[input.carrier as keyof typeof PORTAL_LINKS];
    if (!link) {
      return this.unsupported('Carrier has no configured portal URL for quote workflow.');
    }

    return {
      carrier: input.carrier,
      decision: 'NEEDS_MORE_INFO',
      eAppUrl: link,
      notes: ['This carrier requires a portal-driven eApp flow.'],
    };
  }

  async startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    const override = this.config.carrierLoginUrls?.[input.carrier as CarrierCode];
    const link = override || PORTAL_LINKS[input.carrier as keyof typeof PORTAL_LINKS];
    if (!link) {
      return this.unsupported('Carrier has no configured portal URL for eApp workflow.');
    }

    return {
      carrier: input.carrier,
      decision: 'NEEDS_MORE_INFO',
      eAppUrl: link,
      notes: ['This carrier requires a portal workflow; direct API submission is not available publicly.'],
    };
  }

  async checkUnderwritingStatus(input: { carrier: any; carrierApplicationId: string; policyId?: string; quoteId?: string; }): Promise<UnderwritingResponse> {
    return {
      carrier: input.carrier,
      decision: 'NOT_SUPPORTED',
      error: {
        code: 'UNDERWRITING_STATUS_PORTAL_ONLY',
        message: 'Status polling must be done from carrier portal or partner channel.',
      },
    };
  }
}
