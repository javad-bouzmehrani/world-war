import { Router } from './http/router';
import { registerAdminRoutes } from './routes/admin';
import { registerCombatRoutes } from './routes/combat';
import { registerPlayerRoutes } from './routes/players';
import { registerPublicRoutes } from './routes/public';
import { registerShopRoutes } from './routes/shop';

const router = new Router();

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
