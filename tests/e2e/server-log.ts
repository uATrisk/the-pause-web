import { tmpdir } from "node:os";
import { join } from "node:path";

export const SERVER_LOG = join(tmpdir(), "the-pause-e2e-server.log");
