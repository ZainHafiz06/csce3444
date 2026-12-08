// Push and local notifications are native-only; these are no-ops in the browser.
export async function registerForPush(_uid: string): Promise<string | null> {
  return null;
}

export async function scheduleLocal(_title: string, _body: string, _secondsFromNow: number): Promise<string> {
  return '';
}

export async function cancelLocal(_id: string) {}
