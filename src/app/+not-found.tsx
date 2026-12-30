import { Redirect } from 'expo-router';

/** Unknown links open the calculator. */
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
