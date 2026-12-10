import { connectDatabase } from "./config/db";
import { startServer } from "./config/server";

const bootstrap = async () => {
  await connectDatabase();
  startServer();
};
bootstrap().catch((error: unknown) => {
  const errorName = error instanceof Error ? error.name : "UnknownError";
  console.error(`Unable to start HelpDesk Lite server (${errorName})`);
  process.exit(1);
});
