import { Router } from './http/router';
import { registerAdminRoutes } from './routes/admin';
import { registerAuthRoutes } from './routes/auth';
import { registerCombatRoutes } from './routes/combat';
import { registerDashboardRoutes } from './routes/dashboard';
import { registerEconomyRoutes } from './routes/economy';
import { registerExchangeRoutes } from './routes/exchange';
import { registerEventRoutes } from './routes/events';
import { registerFontRoutes } from './routes/fonts';
import { registerGlobeRoutes } from './routes/globe';
import { registerNewsRoutes } from './routes/news';
import { registerPeopleRoutes } from './routes/people';
import { registerDiplomacyRoutes } from './routes/diplomacy';
import { registerIndustryRoutes } from './routes/industry';
import { registerFactoryRoutes } from './routes/factories';
import { registerLogisticsRoutes } from './routes/logistics';
import { registerWarlogRoutes } from './routes/warlog';
import { registerPlayerRoutes } from './routes/players';
import { registerRadarRoutes } from './routes/radar';
import { registerUtilityRoutes } from './routes/utilities';
import { registerPublicRoutes } from './routes/public';
import { registerRoomRoutes } from './routes/rooms';
import { registerShopRoutes } from './routes/shop';
import { registerStatecraftRoutes } from './routes/statecraft';
import { registerUiRoutes } from './routes/ui';
import { registerWarRoutes } from './routes/war';
import { runWorldTick } from './services/tick';

const router = new Router();

registerUiRoutes(router);
registerFontRoutes(router);
registerGlobeRoutes(router);
registerPublicRoutes(router);
registerAuthRoutes(router);
registerRoomRoutes(router);
registerPlayerRoutes(router);
registerRadarRoutes(router);
registerShopRoutes(router);
registerEconomyRoutes(router);
registerNewsRoutes(router);
registerPeopleRoutes(router);
registerDiplomacyRoutes(router);
registerCombatRoutes(router);
registerWarRoutes(router);
registerEventRoutes(router);
registerStatecraftRoutes(router);
registerDashboardRoutes(router);
registerIndustryRoutes(router);
registerFactoryRoutes(router);
registerUtilityRoutes(router);
registerExchangeRoutes(router);
registerLogisticsRoutes(router);
registerWarlogRoutes(router);
registerAdminRoutes(router);

export default {
	fetch(request: Request, env: Env, executionCtx: ExecutionContext): Promise<Response> {
		return router.handle(request, env, executionCtx);
	},
	// Every minute the world moves on by itself: salvoes land, convoys arrive,
	// the news and the events advance. Without it a clock only ticks when a page
	// is open, and an offline defender is hit whenever they next come back.
	scheduled(controller: ScheduledController, env: Env, executionCtx: ExecutionContext): void {
		const now = Math.floor(controller.scheduledTime / 1000);
		executionCtx.waitUntil(runWorldTick(env.DB, now));
	},
} satisfies ExportedHandler<Env>;
