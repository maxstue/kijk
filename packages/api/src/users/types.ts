import type * as Api from '@kijk/api/generated/types';

/** The current account state. */
export type CurrentUser = Api.CurrentUserResponse;
/** The parts of Kijk that are switched on for the current user. */
export type Features = Api.FeaturesResponse;
/** The state of an export of all data the current user may see. */
export type DataExport = Api.DataExportResponse;
/** A pending invitation in the current user's inbox. */
export type ReceivedInvitation = Api.ReceivedInvitationResponse;
/** A user who completed onboarding. */
export type ReadyCurrentUser = Api.GetMeUserResponse;

/** Returns whether a current-account response contains a fully initialized Kijk user. */
export function isReadyCurrentUser(
  response: CurrentUser,
): response is CurrentUser & { status: 'Ready'; user: ReadyCurrentUser } {
  return response.status === 'Ready' && response.user !== undefined;
}

/** Changes to the user's settings. */
export interface UpdateUserData {
  aiEnabled?: boolean | null;
  invitationEmailsEnabled?: boolean | null;
  analyticsConsent?: 'Accepted' | 'Declined' | null;
  sensitiveDataConsent?: boolean | null;
  useDefaultResources?: boolean | null;
  useExternalProfile?: boolean | null;
  userName?: string | null;
}

/** Onboarding form data. */
export interface WelcomeUserData {
  analyticsConsent: 'Accepted' | 'Declined';
  displayName: string;
  spaceName: string;
  useDefaultResources: boolean;
  useExternalProfile: boolean;
}
