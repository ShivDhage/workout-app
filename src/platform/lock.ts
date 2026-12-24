// Face ID, or the passcode when Face ID is off or not available. Expo Go can only ask for the passcode.
import * as LocalAuthentication from 'expo-local-authentication';

/** True when the owner unlocked, or when the phone has no lock at all to ask for. */
export async function unlock(reason: string): Promise<boolean> {
  try {
    if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return true;
    return (await LocalAuthentication.authenticateAsync({ promptMessage: reason })).success;
  } catch {
    return false;
  }
}
