import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { forgotPasswordHandler, loginHandler, logoutHandler, meHandler, refreshHandler, registerHandler, resetPasswordHandler, updateMeHandler } from './auth.controller.js';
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
authRouter.patch('/me', requireAuth, updateMeHandler);
// Logout accepts either the access token or the httpOnly refresh cookie.
authRouter.post('/logout', optionalAuth, logoutHandler);
export default authRouter;
