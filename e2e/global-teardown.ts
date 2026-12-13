import { removeTestAccounts } from "./db";

export default async function teardown() {
  await removeTestAccounts();
}
