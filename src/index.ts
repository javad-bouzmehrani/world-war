import { Router } from './http/router';
import { registerAdminRoutes } from './routes/admin';
import { registerCombatRoutes } from './routes/combat';
import { registerEconomyRoutes } from './routes/economy';
import { registerExchangeRoutes } from './routes/exchange';
import { registerEventRoutes } from './routes/events';
import { registerFontRoutes } from './routes/fonts';
import { registerGlobeRoutes } from './routes/globe';
import { registerNewsRoutes } from './routes/news';
import { registerPeopleRoutes } from './routes/people';
import { registerDiplomacyRoutes } from './routes/diplomacy';
import { registerIndustryRoutes } from './routes/industry';
import { registerLogisticsRoutes } from './routes/logistics';
import { registerPlayerRoutes } from './routes/players';
import { registerPublicRoutes } from './routes/public';
import { registerShopRoutes } from './routes/shop';
import { registerStatecraftRoutes } from './routes/statecraft';
import { registerUiRoutes } from './routes/ui';
import { registerWarRoutes } from './routes/war';

const router = new Router();

registerUiRoutes(router);
registerFontRoutes(router);
registerGlobeRoutes(router);
registerPublicRoutes(router);
registerPlayerRoutes(router);
registerShopRoutes(router);
registerEconomyRoutes(router);
registerNewsRoutes(router);
registerPeopleRoutes(router);
registerDiplomacyRoutes(router);
registerCombatRoutes(router);
registerWarRoutes(router);
registerEventRoutes(router);
registerStatecraftRoutes(router);
registerIndustryRoutes(router);
registerExchangeRoutes(router);
registerLogisticsRoutes(router);
registerAdminRoutes(router);

export default {
	fetch(request: Request, env: Env, executionCtx: ExecutionContext): Promise<Response> {
		return router.handle(request, env, executionCtx);
	},
} satisfies ExportedHandler<Env>;
