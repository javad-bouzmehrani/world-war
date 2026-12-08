import { Router } from './http/router';
import { registerAdminRoutes } from './routes/admin';
import { registerCombatRoutes } from './routes/combat';
import { registerFontRoutes } from './routes/fonts';
import { registerGlobeRoutes } from './routes/globe';
import { registerPlayerRoutes } from './routes/players';
import { registerPublicRoutes } from './routes/public';
import { registerShopRoutes } from './routes/shop';
import { registerUiRoutes } from './routes/ui';

const router = new Router();

registerUiRoutes(router);
registerFontRoutes(router);
registerGlobeRoutes(router);
registerPublicRoutes(router);
registerPlayerRoutes(router);
registerShopRoutes(router);
registerCombatRoutes(router);
registerAdminRoutes(router);

export default {
	fetch(request: Request, env: Env, executionCtx: ExecutionContext): Promise<Response> {
		return router.handle(request, env, executionCtx);
	},
} satisfies ExportedHandler<Env>;
