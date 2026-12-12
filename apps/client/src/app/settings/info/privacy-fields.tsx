import { Switch } from '@kijk/ui/components/switch';
import type { Control } from 'react-hook-form';

import { FormControl, FormDescription, FormField, FormItem, FormLabel } from '@/shared/components/form';

import type { PrivacyFormValues } from './privacy-form';
interface PrivacyFieldsProps {
  control: Control<PrivacyFormValues>;
}
export function PrivacyFields({ control }: PrivacyFieldsProps) {
  return (
    <>
      <FormField
        control={control}
        name='invitationEmailsEnabled'
        render={({ field }) => (
          <FormItem className='flex flex-row items-center justify-between rounded border p-4'>
            <div className='space-y-0.5'>
              <FormLabel className='text-base'>Invitation emails</FormLabel>
              <FormDescription>
                Email me when a new space invitation arrives in my Kijk inbox. Turning this off keeps invitations in the
                inbox.
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='enableAnalytics'
        render={({ field }) => (
          <FormItem className='flex flex-row items-center justify-between rounded border p-4'>
            <div className='space-y-0.5'>
              <FormLabel className='text-base'>Share analytics and performance data</FormLabel>
              <FormDescription>
                Optional product analytics and sanitized router tracing (Sentry and PostHog) help us understand feature
                usage and navigation performance. Tracing starts only after consent, samples 10% of navigations, and
                excludes route parameters and request tracing. Turning this off stops new performance traces. Minimal
                technical error reports are separate and remain active so we can detect and fix problems. They contain
                scrubbed diagnostics and a short-lived request correlation ID, not account IDs or submitted space,
                resource or consumption values.{' '}
                <a
                  className='text-foreground underline underline-offset-4'
                  href='/privacy'
                  rel='noopener noreferrer'
                  target='_blank'
                >
                  Learn more in our Privacy Policy.
                </a>
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='enableAi'
        render={({ field }) => (
          <FormItem className='flex flex-row items-center justify-between rounded border p-4'>
            <div className='space-y-0.5'>
              <FormLabel className='text-base'>AI features</FormLabel>
              <FormDescription>
                Off by default. Turning it on is your consent to let Kijk suggest categories for imported transactions
                with an AI provider; you still see and start every request yourself. When this is off, Kijk never sends
                anything to an AI provider on your behalf, whatever the space setting says.
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='sensitiveDataConsent'
        render={({ field }) => (
          <FormItem className='flex flex-row items-center justify-between rounded border p-4'>
            <div className='space-y-0.5'>
              <FormLabel className='text-base'>Sensitive data in bank exports</FormLabel>
              <FormDescription>
                Your explicit consent (GDPR Article 9(2)(a)) to store and process bank transactions, which can reveal
                sensitive information such as health, religion, political opinions or union membership. Kijk only
                imports bank exports for you while this is on. Withdrawing it does not delete transactions you already
                imported; delete them or your account if you want them gone.
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  );
}
