import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ErrorPageLayout } from './ErrorPageLayout';
import styles from './ErrorPageLayout.stories.module.scss';

const goHome = <ButtonLink href="/">Go to home page</ButtonLink>;
const tryAgain = (
  <Button variant="primary" onClick={fn()}>
    Try again
  </Button>
);
const signOut = (
  <Button variant="secondary" onClick={fn()}>
    Sign out
  </Button>
);

const meta = {
  title: 'Layout/ErrorPageLayout',
  component: ErrorPageLayout,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    actions: { control: false },
    children: { control: 'text' },
  },
} satisfies Meta<typeof ErrorPageLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotFound: Story = {
  args: {
    status: 'Error 404',
    heading: 'Page not found',
    children: <p>The address does not match any page.</p>,
    actions: goHome,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('main', { name: 'Page not found' })).toBeInTheDocument();
    await expect(canvas.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  },
};

export const Forbidden: Story = {
  args: {
    status: 'Error 403',
    heading: 'No permission',
    children: <p>Your account is not allowed to open this page.</p>,
    actions: goHome,
  },
};

export const NoAccess: Story = {
  args: {
    status: 'No access',
    heading: 'No access',
    children: <p>Your account is not allowed to use Drozdimate. Ask an administrator for access.</p>,
    actions: signOut,
  },
};

export const ServerErrorWithCode: Story = {
  args: {
    status: 'Error 500',
    heading: 'Something went wrong',
    children: <p>We could not finish that. Try again, and if it keeps failing, quote the reference code.</p>,
    referenceCode: '4bf92f3577b34da6a3ce929d0e0e4736',
    actions: (
      <>
        {tryAgain}
        <ButtonLink href="/" variant="secondary">
          Go to home page
        </ButtonLink>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('4bf92f3577b34da6a3ce929d0e0e4736')).toBeInTheDocument();
  },
};

export const ServerErrorWithoutCode: Story = {
  args: { ...ServerErrorWithCode.args, referenceCode: undefined },
};

export const ServiceUnavailable: Story = {
  args: {
    status: 'Error 503',
    heading: 'Service unavailable',
    children: <p>Drozdimate is temporarily unavailable. Try again in a moment.</p>,
    actions: tryAgain,
  },
};

const signInFailedActions = (
  <>
    {tryAgain}
    {signOut}
  </>
);

const signInFailed = (text: string): Story => ({
  args: {
    status: 'Sign-in',
    heading: 'Sign-in failed',
    children: <p>{text}</p>,
    actions: signInFailedActions,
  },
});

export const SignInCancelled = signInFailed('Sign-in was cancelled.');
export const SignInProviderError = signInFailed('The sign-in service returned an error.');
export const SignInProviderUnreachable = signInFailed('The sign-in service cannot be reached right now.');
export const SignInEmailMissing = signInFailed(
  'Your account has no valid e-mail address. Ask an administrator to add one.',
);
export const SignInEmailTaken = signInFailed(
  'Your e-mail address already belongs to another Drozdimate account. Sign out and use that account, or ask an administrator.',
);

export const NarrowViewport: Story = {
  args: ServerErrorWithCode.args,
  render: (args) => (
    <div className={styles.Narrow}>
      <ErrorPageLayout {...args} />
    </div>
  ),
};
