export async function cancel(_id: string) {}
export async function scheduleAt(_id: string, _date: Date, _title: string, _body: string) {}
export async function scheduleDaily(_id: string, _hour: number, _minute: number, _title: string, _body: string) {}
export async function cancelAll(_prefix: string) {}
