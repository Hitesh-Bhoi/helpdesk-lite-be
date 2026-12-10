import { connectDatabase } from "./config/db";
import { startServer } from "./config/server";

// Bootstrap the application by connecting to the database and starting the server.
const bootstrap = async () => {
  // Do not accept requests until the database connection is established.
  await connectDatabase();
  startServer();
};
bootstrap().catch((error: unknown) => {
  // Avoid logging raw connection errors, which may contain credentials from the URI.
  const errorName = error instanceof Error ? error.name : "UnknownError";
  console.error(`Unable to start HelpDesk Lite server (${errorName})`);
  process.exit(1);
});
