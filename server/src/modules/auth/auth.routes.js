import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { forgotPasswordHandler, loginHandler, logoutHandler, meHandler, refreshHandler, registerHandler, resetPasswordHandler, } from './auth.controller.js';
const authRouter = Router();
// Public auth routes (REQ-NFR-01)
authRouter.post('/register', registerHandler);
authRouter.post('/login', loginHandler);
authRouter.post('/refresh', refreshHandler);
authRouter.post('/forgot-password/otp', forgotPasswordHandler);
authRouter.post('/forgot-password', forgotPasswordHandler);
authRouter.post('/reset-password', resetPasswordHandler);
// Protected auth routes
authRouter.get('/me', requireAuth, meHandler);
authRouter.post('/logout', requireAuth, logoutHandler);
export default authRouter;
