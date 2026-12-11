import { ClerkProvider, useAuth, useUser } from '@clerk/tanstack-react-start';
import type { PropsWithChildren } from 'react';

import { config } from '@/shared/config/env';
import { AppAuthContext } from '@/shared/runtime/auth';

interface Props extends PropsWithChildren {
  nonce?: string;
}

/** Web-only Clerk integration. Mounts only on sign-in and app routes. */
export function WebAuthProvider({ children, nonce }: Props) {
  if (!config.AuthPublishableKey) {
    return (
      <AppAuthContext value={{ isLoaded: true, isSignedIn: false, signOut: async () => {} }}>{children}</AppAuthContext>
    );
  }
  return (
    <ClerkProvider afterSignOutUrl='/' nonce={nonce} publishableKey={config.AuthPublishableKey}>
      <AuthBridge>{children}</AuthBridge>
    </ClerkProvider>
  );
}

interface AuthBridgeProps extends PropsWithChildren {}

function AuthBridge({ children }: AuthBridgeProps) {
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  return (
    <AppAuthContext
      value={{
        isLoaded,
        isSignedIn,
        identity: user
          ? {
              externalProviders: user.externalAccounts.map((account) => account.provider),
              passwordEnabled: user.passwordEnabled,
            }
          : undefined,
        signOut: async () => {
          await signOut();
        },
      }}
    >
      {children}
    </AppAuthContext>
  );
}
