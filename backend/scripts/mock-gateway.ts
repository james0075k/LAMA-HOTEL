// Local mock payment gateway for dev + Playwright: `pnpm mock:gateway` (port 4010).
// Point the API at it: KHALTI_BASE_URL=http://127.0.0.1:4010/khalti, ESEWA_FORM_URL=…/esewa/form,
// ESEWA_STATUS_URL=…/esewa/status, CARD_GATEWAY=mock, MOCK_GATEWAY_URL=http://127.0.0.1:4010
import { startMockGateway } from "../tests/mock-gateway/server";

const port = Number(process.env.MOCK_GATEWAY_PORT ?? 4010);
const secret = process.env.ESEWA_SECRET_KEY ?? "8gBm/:&EnhH.1/q";
const gw = await startMockGateway({ port, esewaSecret: secret });
process.stdout.write(`Mock payment gateway on ${gw.url} (Khalti /khalti, eSewa /esewa, cards /card)\n`);
process.on("SIGINT", () => void gw.close().then(() => process.exit(0)));
process.on("SIGTERM", () => void gw.close().then(() => process.exit(0)));
