const { spawn } = require("child_process");
const path = require("path");

const PORT = process.env.PORT || "4010";
const HOST = "127.0.0.1";
const BASE_URL = `http://${HOST}:${PORT}`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(maxAttempts = 80) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const response = await fetch(`${BASE_URL}/health`);
      const body = await response.text();
      return { status: response.status, body };
    } catch (_error) {
      await sleep(500);
    }
  }
  throw new Error("Server did not become ready in time.");
}

async function run() {
  const projectRoot = path.resolve(__dirname, "..");
  const command = process.platform === "win32" ? "cmd.exe" : "npm";
  const args =
    process.platform === "win32"
      ? ["/c", `npm run dev -- --hostname ${HOST} --port ${PORT}`]
      : ["run", "dev", "--", "--hostname", HOST, "--port", PORT];
  const server = spawn(command, args, {
    cwd: projectRoot,
    stdio: "ignore",
    env: { ...process.env },
  });

  try {
    const { status, body } = await waitForServer();
    if (status !== 200) {
      throw new Error(`Expected status 200, received ${status}.`);
    }

    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch (_error) {
      throw new Error(`Expected JSON response, received: ${body}`);
    }

    if (parsed.status !== "ok") {
      throw new Error(`Expected {\"status\":\"ok\"}, received: ${body}`);
    }

    console.log("Health check OK");
  } finally {
    if (!server.killed) {
      server.kill();
    }
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
