// PM2 apps for one environment. Usage on the server:
//   DEPLOY_ENV=production pm2 startOrReload infra/pm2/ecosystem.config.cjs --update-env
const env = process.env.DEPLOY_ENV === "staging" ? "staging" : "production";
const base = `/home/deploy/yolmo/${env}`;
const cur = `${base}/current`;
const ports = env === "production" ? { web: 3000, api: 4000 } : { web: 3100, api: 4100 };
const suffix = env === "production" ? "" : "-stg";
const instances = env === "production" ? 2 : 1;

module.exports = {
  apps: [
    {
      name: `web${suffix}`,
      cwd: `${cur}/frontend`,
      script: "server.js", // Next.js standalone output
      node_args: `--env-file=${base}/shared/frontend.env`,
      exec_mode: "cluster",
      instances,
      env: { NODE_ENV: "production", PORT: ports.web, HOSTNAME: "127.0.0.1" },
      max_memory_restart: "700M",
      kill_timeout: 8000,
    },
    {
      name: `api${suffix}`,
      cwd: `${cur}/backend`,
      script: "dist/server.js",
      node_args: `--env-file=${base}/shared/backend.env`,
      exec_mode: "cluster",
      instances,
      env: { NODE_ENV: "production", PORT: ports.api },
      max_memory_restart: "500M",
      kill_timeout: 8000,
      listen_timeout: 10000,
    },
    {
      name: `worker${suffix}`,
      cwd: `${cur}/backend`,
      script: "dist/worker.js", // BullMQ workers: expire holds, emails, reports
      node_args: `--env-file=${base}/shared/backend.env`,
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
      max_memory_restart: "300M",
    },
  ],
};
