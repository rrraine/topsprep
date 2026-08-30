import { SignInScreen } from '@topsprep/ui';
import { ADMIN_SIGN_IN_FEATURES } from './constants/sign-in.constant';

export default function Home(): React.JSX.Element {
  return (
    <SignInScreen
      logoLabel="TOPSPREP Admin"
      heading="Admin Panel for TOPSPREP"
      subheading="Manage the content bank, review AI-drafted items, and oversee student progress analytics for TOPCIT exam prep."
      features={ADMIN_SIGN_IN_FEATURES}
      welcomeSubheading="Sign in to manage TOPSPREP content and students"
      allowSignUp={false}
    />
  );
}
