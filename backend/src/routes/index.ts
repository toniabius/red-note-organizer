import { Router } from 'express';
import { postsRouter } from './posts';
import { categoriesRouter } from './categories';
import { todosRouter } from './todos';
import { importRouter } from './import';
import searchRouter from './search';
import exportRouter from './export';

const router = Router();

// Mount route modules
router.use('/posts', postsRouter);
router.use('/categories', categoriesRouter);
router.use('/todos', todosRouter);
router.use('/import', importRouter);
router.use('/search', searchRouter);
router.use('/export', exportRouter);

// Debug routes disabled for now

export { router as apiRouter };