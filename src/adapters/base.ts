import { DecisionStatus, UnderwritingAdapter, UnderwritingRequest, UnderwritingResponse } from '../shared/types';

export abstract class AbstractAdapter implements UnderwritingAdapter {
  abstract carrier: string;

  abstract quote(input: UnderwritingRequest): Promise<UnderwritingResponse>;
  abstract startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse>;
  abstract checkUnderwritingStatus(input: {
    carrier: any;
    carrierApplicationId: string;
    policyId?: string;
    quoteId?: string;
  }): Promise<UnderwritingResponse>;

  protected unsupported(message: string): UnderwritingResponse {
    return {
      carrier: this.carrier,
      decision: 'NOT_SUPPORTED' as DecisionStatus,
      error: {
        code: 'NOT_SUPPORTED',
        message,
      },
      notes: ['Endpoint not available for this carrier through public APIs.'],
    };
  }

  protected withTraceId(response: UnderwritingResponse, traceId: string): UnderwritingResponse {
    return { ...response, traceId, carrier: this.carrier as any };
  }
}
