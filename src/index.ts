import { Router } from './http/router';
import { registerAuthRoutes } from './routes/auth';
import { registerFontRoutes } from './routes/fonts';
import { registerGlobeRoutes } from './routes/globe';
import { registerPublicRoutes } from './routes/public';
import { registerUiRoutes } from './routes/ui';

const router = new Router();

registerUiRoutes(router);
registerFontRoutes(router);
registerGlobeRoutes(router);
registerPublicRoutes(router);
registerAuthRoutes(router);

export default {
	fetch(request: Request, env: Env, executionCtx: ExecutionContext): Promise<Response> {
		return router.handle(request, env, executionCtx);
	},
} satisfies ExportedHandler<Env>;
