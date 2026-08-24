import {
  AdapterConfig,
  CarrierCode,
  UnderwritingAdapter,
  UnderwritingRequest,
  UnderwritingResponse,
} from './shared/types';
import { CorebridgeAdapter } from './adapters/corebridge';
import { ChubbAdapter } from './adapters/chubb';
import { EthosAdapter } from './adapters/ethos';
import { InstaBrainAdapter } from './adapters/instabrain';
import { PortalAdapter } from './adapters/portal';

export { AdapterConfig, UnderwritingRequest, UnderwritingResponse, CarrierCode } from './shared/types';

export interface UnderwritingEngineConfig {
  instabrain?: AdapterConfig['instabrain'];
  ethos?: AdapterConfig['ethos'];
  chubb?: AdapterConfig['chubb'];
  corebridge?: AdapterConfig['corebridge'];
  portalLinks?: Record<string, string>;
}

function buildAdapters(config: UnderwritingEngineConfig): Record<string, UnderwritingAdapter> {
  const adapters: Record<string, UnderwritingAdapter> = {};

  if (config.instabrain) {
    adapters.INSTABRAIN = new InstaBrainAdapter(config.instabrain);
  }

  if (config.ethos) {
    adapters.ETHOS = new EthosAdapter(config.ethos);
  }

  if (config.chubb) {
    adapters.CHUBB = new ChubbAdapter(config.chubb);
  }

  if (config.corebridge) {
    adapters.COREBRIDGE = new CorebridgeAdapter(config.corebridge);
  }

  const portalAdapter = new PortalAdapter({
    carrierLoginUrls: config.portalLinks as Record<CarrierCode, string>,
  });
  adapters.PORTAL_FALLBACK = portalAdapter;

  return adapters;
}

export class UnderwritingEngine {
  private adapters: Record<string, UnderwritingAdapter>;

  constructor(private config: UnderwritingEngineConfig) {
    this.adapters = buildAdapters(config);
  }

  private resolveAdapter(carrier: CarrierCode): UnderwritingAdapter {
    return this.adapters[carrier] ?? this.adapters.PORTAL_FALLBACK;
  }

  async quote(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    const adapter = this.resolveAdapter(input.carrier);
    return adapter.quote(input);
  }

  async startEApp(input: UnderwritingRequest): Promise<UnderwritingResponse> {
    const adapter = this.resolveAdapter(input.carrier);
    return adapter.startEApp(input);
  }

  async checkUnderwritingStatus(args: {
    carrier: CarrierCode;
    carrierApplicationId: string;
    policyId?: string;
    quoteId?: string;
  }): Promise<UnderwritingResponse> {
    const adapter = this.resolveAdapter(args.carrier);
    return adapter.checkUnderwritingStatus(args);
  }

  supportedCarriers(): CarrierCode[] {
    return ['INSTABRAIN', 'ETHOS', 'CHUBB', 'COREBRIDGE', 'PORTAL_FALLBACK'];
  }
}
