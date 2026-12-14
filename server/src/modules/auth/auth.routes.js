import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { changePasswordHandler, forgotPasswordHandler, healthHistoryHandler, loginHandler, logoutHandler, meHandler, recordWeightHandler, refreshHandler, registerHandler, resetPasswordHandler, updateMeHandler, verifyPasswordResetOtpHandler } from './auth.controller.js';
const authRouter = Router();
// Public auth routes (REQ-NFR-01)
authRouter.post('/register', registerHandler);
authRouter.post('/login', loginHandler);
authRouter.post('/refresh', refreshHandler);
// Password recovery: email -> 6-digit OTP -> one-time reset token -> new password
authRouter.post('/forgot-password/otp', forgotPasswordHandler);
authRouter.post('/forgot-password', forgotPasswordHandler);
authRouter.post('/verify-password-reset-otp', verifyPasswordResetOtpHandler);
authRouter.post('/reset-password', resetPasswordHandler);
// Protected auth routes
authRouter.get('/me', requireAuth, meHandler);
authRouter.patch('/me', requireAuth, updateMeHandler);
authRouter.put('/me', requireAuth, updateMeHandler);
authRouter.post('/me/weight', requireAuth, recordWeightHandler);
authRouter.get('/me/health-history', requireAuth, healthHistoryHandler);
authRouter.post('/change-password', requireAuth, changePasswordHandler);
// Logout accepts either the access token or the httpOnly refresh cookie.
authRouter.post('/logout', optionalAuth, logoutHandler);
export default authRouter;
