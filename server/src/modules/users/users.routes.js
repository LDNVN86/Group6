import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  getMeHandler,
  replaceAllergiesHandler,
  updateHealthProfileHandler,
  updatePreferencesHandler,
} from './users.controller.js';

const usersRouter = Router();

usersRouter.use(requireAuth);

// Member profile, HealthProfile, ProfilePreference, UserAllergy (api-spec.md Section 2)
usersRouter.get('/me', getMeHandler);
usersRouter.put('/me/health-profile', updateHealthProfileHandler);
usersRouter.put('/me/preferences', updatePreferencesHandler);
usersRouter.put('/me/allergies', replaceAllergiesHandler);

export default usersRouter;
