import { Router } from 'express';
import {
  bootstrap,
  deleteUsuario,
  listUsuarios,
  login,
  me,
  register,
  updateUsuario,
} from '../controllers/authController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';

const router = Router();

// Público: primeiro ADMIN de uma empresa que ainda não tem usuários.
router.post('/bootstrap', bootstrap);
router.post('/login', login);

// Somente um ADMIN gerencia usuários, e sempre dentro do próprio tenant.
router.post('/register', authenticate, authorize('ADMIN'), register);
router.get('/usuarios', authenticate, authorize('ADMIN'), listUsuarios);
router.put('/usuarios/:id', authenticate, authorize('ADMIN'), updateUsuario);
router.delete('/usuarios/:id', authenticate, authorize('ADMIN'), deleteUsuario);
router.get('/me', authenticate, me);

export default router;
