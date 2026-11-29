import type {Metadata} from 'next';
import LoginPortal from './components/LoginPortal';

export const metadata: Metadata = {
  title: 'ورود | آراز گلد گالری',
};

export default function HomePage() {
  return <LoginPortal />;
}
