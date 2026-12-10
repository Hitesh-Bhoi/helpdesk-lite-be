import { dbConfig } from "./config/db";
import { serverConfig } from "./config/server";

const bootstrap = async () => {
  await dbConfig();
  serverConfig();
};
bootstrap().catch((error: unknown) => {
  const errorName = error instanceof Error ? error.name : "UnknownError";
  console.error(`Unable to start HelpDesk Lite server (${errorName})`);
  process.exit(1);
});
