import { createRoutes, dispatch } from '@spike/mock-api/routes';
import { createStore } from '@spike/mock-api/store';

const routes = createRoutes(createStore());

const handle = (request: Request) => dispatch(routes, request);

export { handle as GET, handle as POST };
